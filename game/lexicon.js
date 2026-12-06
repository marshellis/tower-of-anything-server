/* Tower of Anything — the move reader's dictionary.
 *
 * Every table maps a KEY to data with `words` (synonyms, "|" separated, multi-word phrases allowed).
 * The reader (interpreter.js) stems and typo-matches against all of these, then COMBINES them,
 * so adding words here adds moves. Renderer contract (game.js): every `forms` entry needs a
 * `delivery` the renderer knows, every element a `particle` it knows.
 *
 *   deliveries: melee projectile beam area rain ground vortex wave summon throw charge self
 *   particles : flame spark shard droplet smoke leaf star bubble dust ember void note heart pixel petal snow goo
 *   statuses  : listed in statusList
 *
 * `forms` ends with NEW_FORMS: ~100 named special moves (dragon fist, spirit bomb, chain lightning, army of skeletons,
 * smoke bomb, time rewind...), each drawn by its own effect in moves.js.
 * Also here: `subjects` = the hand-written table plus SUBJECT_DATA (a compact one-line-per-group table, parsed at load
 * into the same { words, emoji, arch, element?, power?, effect? } shape); MORE (extra synonyms and kid slang appended
 * to the tables); effect / intensity / verb entries may carry `form` + `element` defaults used when that is all the
 * player typed ("confuse him", "sigma"); `emojiWords` (typed emoji read as words); `blocked*` (kid safety, see below).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TowerLexicon = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const statusList = ['burn', 'freeze', 'stun', 'poison', 'pull', 'push', 'lift', 'slow', 'blind', 'shrink', 'confuse', 'drain', 'weaken'];

  // ---------------- ELEMENTS ----------------
  // colors: [main, secondary, glow]. counters: elements this one BLOCKS well when used as a defence.
  const elements = {
    force: { words: 'physical|power|powerful|strength|strong|muscle|brute|kinetic|impact|martial|kung fu|karate|boxing', colors: ['#ffffff', '#cfd8ff', '#9fb4ff'], particle: 'dust', adj: 'Mighty', defaultForm: 'punch' },
    energy: { words: 'energy|ki|chi|aura|mana|magic|magical|arcane|spell|mystic|ether|power up|spirit energy', colors: ['#7df9ff', '#3fa9ff', '#c4f5ff'], particle: 'spark', adj: 'Energy', defaultForm: 'orb', power: 0.3 },
    fire: { words: 'fire|flame|flaming|fiery|blaze|blazing|burn|burning|inferno|hot|heat|pyro|ember|scorch|torch|firey|flamethrower|combust|ignite|incinerate|sun fire|hellfire|wildfire|campfire|bonfire', colors: ['#ff5a00', '#ffcc00', '#ff2a00'], particle: 'flame', effect: 'burn', adj: 'Flaming', defaultForm: 'orb', counters: ['ice', 'nature', 'paper', 'candy', 'slime'] },
    ice: { words: 'ice|icy|frost|frosty|freeze|freezing|frozen|cold|chill|chilly|glacier|glacial|cryo|blizzard|arctic|polar|sleet|hail|icicle|permafrost|snowy', colors: ['#9be8ff', '#e8fbff', '#4fc3ff'], particle: 'shard', effect: 'freeze', adj: 'Frozen', defaultForm: 'shards', counters: ['water', 'nature', 'wind'] },
    snow: { words: 'snow|snowball|snowflake|snowstorm|flurry|powder snow|avalanche', colors: ['#ffffff', '#dff4ff', '#bfe6ff'], particle: 'snow', effect: 'slow', adj: 'Snowy', defaultForm: 'orb', counters: ['fire'] },
    lightning: { words: 'lightning|thunder|thunderbolt|electric|electricity|shock|zap|volt|voltage|spark|sparky|static|tesla|storm bolt|electro|lightening|charged|plasma bolt|taser', colors: ['#fff35a', '#7fd4ff', '#ffffff'], particle: 'spark', effect: 'stun', adj: 'Thunder', defaultForm: 'bolt', counters: ['water', 'metal'] },
    water: { words: 'water|aqua|wet|splash|ocean|sea|wave|tidal|hydro|river|rain water|liquid|tide|flood|torrent|soak|drench|puddle|lake|tsunami', colors: ['#2fa8ff', '#9ee7ff', '#0a5cff'], particle: 'droplet', effect: 'push', adj: 'Tidal', defaultForm: 'wave', counters: ['fire', 'lava', 'sand', 'acid'] },
    earth: { words: 'earth|rock|rocky|stone|boulder|ground|dirt|mud|terra|mountain|pebble|granite|cliff|quake|earthquake|geo|soil|clay|brick|concrete|gravel', colors: ['#9b6b3d', '#c9a26b', '#5c3d1f'], particle: 'dust', effect: 'stun', adj: 'Stone', defaultForm: 'pillar', counters: ['lightning', 'force', 'sound', 'wind'] },
    wind: { words: 'wind|air|gust|breeze|windy|hurricane|cyclone|typhoon|aero|blow|gale|whirlwind|sky|airy|tornado wind', colors: ['#d8fff4', '#8ff0d2', '#ffffff'], particle: 'smoke', effect: 'push', adj: 'Gale', defaultForm: 'tornado', counters: ['poison', 'smoke', 'bubble'] },
    poison: { words: 'poison|toxic|venom|venomous|toxin|poisonous|sick|plague|virus|germ|disease|rot|rotten|stink|stinky|smelly|fart|gas|sewage', colors: ['#7dff3a', '#b04dff', '#2ecc40'], particle: 'smoke', effect: 'poison', adj: 'Toxic', defaultForm: 'orb', counters: ['nature'] },
    acid: { words: 'acid|acidic|corrosive|corrode|melt|dissolve|caustic', colors: ['#c6ff00', '#6bff2e', '#f2ff9e'], particle: 'goo', effect: 'weaken', adj: 'Acid', defaultForm: 'orb', counters: ['metal'] },
    light: { words: 'light|holy|divine|heaven|heavenly|angel|angelic|radiant|shine|shining|bright|sun|sunlight|solar|sunbeam|glow|glowing|celestial|halo|sacred|blessed|dawn|lumin|photon', colors: ['#fff6c2', '#ffd84a', '#ffffff'], particle: 'star', effect: 'blind', adj: 'Holy', defaultForm: 'beam', counters: ['shadow', 'ghost', 'void', 'dream'] },
    shadow: { words: 'shadow|dark|darkness|evil|night|midnight|shade|doom|death|grim|curse|cursed|demon|demonic|hell|abyss|nightmare|sinister|gloom|umbra|dread|unholy|necro', colors: ['#3a0a5e', '#8a2be2', '#120018'], particle: 'smoke', effect: 'blind', adj: 'Shadow', defaultForm: 'orb', counters: ['light', 'psychic'] },
    void: { words: 'void|black hole|blackhole|singularity|event horizon|nothingness|null|oblivion|vacuum|antimatter|dark matter|wormhole|rift', colors: ['#000000', '#7b2cff', '#ff7af6'], particle: 'void', effect: 'pull', adj: 'Void', defaultForm: 'blackhole', power: 1, counters: ['light', 'cosmic'] },
    cosmic: { words: 'cosmic|space|galaxy|galactic|star|stars|starry|universe|nebula|supernova|astral|planetary|interstellar|orbit|comet dust|cosmos|stellar|alien|asteroid|moon|lunar|celestial body', colors: ['#6a5cff', '#ff6ad5', '#9be8ff'], particle: 'star', effect: 'lift', adj: 'Cosmic', defaultForm: 'meteor', power: 0.8, counters: ['gravity'] },
    plasma: { words: 'plasma|ion|ionic|fusion|reactor|photon blast|neon|hyper beam|particle|quantum', colors: ['#ff3cf5', '#41f0ff', '#ffffff'], particle: 'spark', effect: 'burn', adj: 'Plasma', defaultForm: 'beam', power: 0.5 },
    nuclear: { words: 'nuclear|nuke|atomic|radioactive|radiation|uranium|plutonium|gamma|reactor core|fallout|isotope', colors: ['#b6ff00', '#ffee00', '#ffffff'], particle: 'ember', effect: 'poison', adj: 'Atomic', defaultForm: 'explosion', power: 1 },
    lava: { words: 'lava|magma|molten|volcanic|volcano fire|obsidian|eruption|pyroclastic|hot rock|volcano', colors: ['#ff3d00', '#ffb300', '#7a0d00'], particle: 'ember', effect: 'burn', adj: 'Molten', defaultForm: 'pillar', power: 0.5, counters: ['ice', 'metal'] },
    metal: { words: 'metal|metallic|steel|iron|chrome|titanium|silver metal|gold metal|copper|bronze|robotic|mech|armor plated|blade metal|adamantium|vibranium|tungsten', colors: ['#c0c8d2', '#7c8794', '#ffffff'], particle: 'spark', effect: 'stun', adj: 'Steel', defaultForm: 'blade', counters: ['force', 'earth', 'shard'] },
    nature: { words: 'nature|plant|plants|vine|vines|leaf|leaves|tree|wood|wooden|forest|jungle|flower|thorn|thorns|root|roots|grass|seed|moss|bamboo|garden|druid|bloom|blossom|pollen|ivy|oak|cactus spike', colors: ['#3ddc52', '#a8ff60', '#1f8a30'], particle: 'leaf', effect: 'slow', adj: 'Wild', defaultForm: 'vines', counters: ['water', 'earth', 'lightning'] },
    crystal: { words: 'crystal|crystals|diamond|gem|gems|jewel|quartz|amethyst|ruby|sapphire|emerald|glass|prism|prismatic|shard', colors: ['#c8a2ff', '#7af4ff', '#ffffff'], particle: 'shard', effect: 'stun', adj: 'Crystal', defaultForm: 'shards', power: 0.3, counters: ['light', 'plasma'] },
    sound: { words: 'sound|sonic|noise|loud|scream|shout|yell|roar|music|musical|song|sing|bass|drum|drums|guitar|beat|boom box|speaker|echo|screech|whistle|siren|rap|dubstep', colors: ['#ff8af0', '#ffe35a', '#7afcff'], particle: 'note', effect: 'confuse', adj: 'Sonic', defaultForm: 'shockwave', counters: ['crystal'] },
    psychic: { words: 'psychic|mind|mental|brain|telekinesis|telekinetic|telepathy|hypnosis|hypnotize|illusion|esp|psi|mind control|think|thought|confusion', colors: ['#ff4fd8', '#b26bff', '#ffd1f7'], particle: 'spark', effect: 'confuse', adj: 'Psychic', defaultForm: 'orb', power: 0.3, counters: ['sound', 'force'] },
    time: { words: 'time|clock|chrono|temporal|hourglass|rewind|future|past|slow motion|tick tock|time travel|era', colors: ['#ffd27a', '#7af0ff', '#ffffff'], particle: 'spark', effect: 'slow', adj: 'Time', defaultForm: 'timestop', power: 0.6 },
    gravity: { words: 'gravity|gravitational|weight|heavy|mass|crush|crushing|pressure|graviton|magnetic pull', colors: ['#5a3dff', '#2a1a66', '#bba6ff'], particle: 'void', effect: 'pull', adj: 'Gravity', defaultForm: 'gravitywell', power: 0.5, counters: ['wind'] },
    sand: { words: 'sand|desert|dune|dust storm|sandstorm|sandy|quicksand|sahara', colors: ['#e8c57a', '#ffe7a8', '#a8823a'], particle: 'dust', effect: 'blind', adj: 'Sand', defaultForm: 'tornado', counters: ['water', 'lightning'] },
    steam: { words: 'steam|steamy|vapor|mist|fog|foggy|cloud|cloudy|humid|sauna|boiling', colors: ['#ffffff', '#d6e4ee', '#a7c0d0'], particle: 'smoke', effect: 'blind', adj: 'Steam', defaultForm: 'area', counters: ['fire'] },
    magnet: { words: 'magnet|magnetic|magnetism|polarity|electromagnet|attract|repel', colors: ['#ff3b3b', '#3b6bff', '#ffffff'], particle: 'spark', effect: 'pull', adj: 'Magnetic', defaultForm: 'gravitywell', counters: ['metal'] },
    candy: { words: 'candy|sweet|sugar|sugary|chocolate|lollipop|gummy|cupcake|cake|frosting|sprinkles|jelly|marshmallow|cotton candy|bubblegum|dessert|caramel|syrup|honey', colors: ['#ff7ac8', '#7ae8ff', '#fff07a'], particle: 'heart', effect: 'slow', adj: 'Sugar', defaultForm: 'orb', counters: [] },
    rainbow: { words: 'rainbow|colorful|colourful|multicolor|prismatic rainbow|technicolor|pride|unicorn magic', colors: ['#ff3b3b', '#ffe13b', '#3bb8ff'], particle: 'star', effect: 'confuse', adj: 'Rainbow', defaultForm: 'beam', counters: ['shadow'] },
    ghost: { words: 'ghost|ghostly|spirit|spectral|phantom|soul|haunted|haunt|spooky|ethereal|wraith|poltergeist|undead|zombie energy|ectoplasm', colors: ['#b8fff4', '#6affd4', '#ffffff'], particle: 'smoke', effect: 'weaken', adj: 'Phantom', defaultForm: 'orb', counters: ['force', 'earth'] },
    explosive: { words: 'explosive|explode|exploding|explosion|boom|kaboom|blast|blasting|dynamite|tnt|bomb blast|grenade blast|detonate|firework|fireworks|c4|kablam', colors: ['#ff8a00', '#fff04a', '#ff2a00'], particle: 'ember', effect: 'push', adj: 'Explosive', defaultForm: 'explosion', power: 0.6 },
    slime: { words: 'slime|slimy|goo|gooey|ooze|sticky|glue|gel|jelly slime|mucus|snot|booger', colors: ['#6aff7a', '#c4ff6a', '#2bcf5f'], particle: 'goo', effect: 'slow', adj: 'Slime', defaultForm: 'orb', counters: ['force'] },
    bubble: { words: 'bubble|bubbles|bubbly|foam|soap|soapy|fizz|fizzy|soda', colors: ['#bfefff', '#ffb8f2', '#ffffff'], particle: 'bubble', effect: 'lift', adj: 'Bubble', defaultForm: 'orb', counters: [] },
    digital: { words: 'digital|pixel|pixels|glitch|glitchy|code|hack|hacker|computer|cyber|virus code|data|binary|matrix|8 bit|retro|video game|lag|error|bug', colors: ['#00ff8c', '#00d4ff', '#ff00d4'], particle: 'pixel', effect: 'confuse', adj: 'Glitch', defaultForm: 'beam', counters: ['psychic'] },
    smoke: { words: 'smoke|smoky|ash|soot|smog|smokescreen|smoke bomb|chimney', colors: ['#6b6b6b', '#2c2c2c', '#b0b0b0'], particle: 'smoke', effect: 'blind', adj: 'Smoke', defaultForm: 'area' },
    love: { words: 'love|heart|hearts|kiss|hug|cute|adorable|friendship|kindness|valentine|romance|cuddle', colors: ['#ff4d8d', '#ffb3cf', '#ff0055'], particle: 'heart', effect: 'confuse', adj: 'Lovely', defaultForm: 'orb' },
    dream: { words: 'dream|dreamy|sleep|sleepy|nap|lullaby|snore|snooze|zzz|yawn|drowsy|pillow fort', colors: ['#b0a0ff', '#ffd1ff', '#7a6bff'], particle: 'star', effect: 'stun', adj: 'Dream', defaultForm: 'orb', counters: ['psychic'] },
    chaos: { words: 'chaos|chaotic|random|madness|crazy|insane|wild magic|anarchy|mayhem|havoc|entropy|wacky|silly|goofy|bonkers', colors: ['#ff2fd1', '#2fff7a', '#ffe42f'], particle: 'pixel', effect: 'confuse', adj: 'Chaos', defaultForm: 'explosion', power: 0.4 },
    paper: { words: 'paper|origami|cardboard|book|books|homework|pages|letter|newspaper|tissue', colors: ['#ffffff', '#f2ecd8', '#cfc7b0'], particle: 'petal', adj: 'Paper', defaultForm: 'shards' },
    flower: { words: 'petal|petals|rose|roses|sakura|cherry blossom|lily|tulip|daisy|sunflower|lavender', colors: ['#ffb3d9', '#ff5ca8', '#fff0f7'], particle: 'petal', effect: 'confuse', adj: 'Blossom', defaultForm: 'tornado' },
    blood_moon: { words: 'blood moon|crimson|scarlet|vampire|vampiric', colors: ['#b3001b', '#ff4d4d', '#2b0006'], particle: 'ember', effect: 'drain', adj: 'Crimson', defaultForm: 'orb' },
    // colour words: tint whatever else you said
    red: { words: 'red|reddish', colors: ['#ff2a2a', '#ff7a7a', '#ff0000'], particle: 'spark', colorOnly: true, adj: 'Red' },
    blue: { words: 'blue|bluish|navy|azure', colors: ['#2a6bff', '#7aa6ff', '#0040ff'], particle: 'spark', colorOnly: true, adj: 'Blue' },
    green: { words: 'green|greenish|lime', colors: ['#2aff5a', '#8aff9a', '#00c040'], particle: 'spark', colorOnly: true, adj: 'Green' },
    purple: { words: 'purple|violet|lilac|magenta|indigo', colors: ['#a12aff', '#cf8aff', '#7a00ff'], particle: 'spark', colorOnly: true, adj: 'Purple' },
    pink: { words: 'pink|hot pink|rose pink|fuchsia', colors: ['#ff5ccf', '#ffb0e6', '#ff00aa'], particle: 'spark', colorOnly: true, adj: 'Pink' },
    gold: { words: 'gold|golden|yellow|gilded', colors: ['#ffd700', '#fff09a', '#ffb000'], particle: 'star', colorOnly: true, adj: 'Golden' },
    orange: { words: 'orange|amber|tangerine', colors: ['#ff8c1a', '#ffc07a', '#ff6a00'], particle: 'spark', colorOnly: true, adj: 'Orange' },
    white: { words: 'white|silver|pale|ivory', colors: ['#ffffff', '#e0e6ff', '#c8d0ff'], particle: 'star', colorOnly: true, adj: 'White' },
    black: { words: 'black|ebony|onyx|jet black', colors: ['#141414', '#5a5a5a', '#7b2cff'], particle: 'smoke', colorOnly: true, adj: 'Black' },
    cyan: { words: 'cyan|teal|turquoise|aqua blue', colors: ['#00f0ff', '#8afcff', '#00b8d4'], particle: 'spark', colorOnly: true, adj: 'Cyan' },
  };

  // ---------------- FORMS (the shape of the move) ----------------
  // role: attack | defend | heal | buff | move. power = base power (1-10). charge = base seconds. dmg = damage multiplier.
  const forms = {
    // --- melee ---
    punch: { words: 'punch|fist|jab|hook|haymaker|sucker punch|knuckle|knuckles|box|falcon punch|one punch|power punch|right hook|left hook|smack', delivery: 'melee', power: 3, charge: 0.15, title: 'Punch', effects: ['push'] },
    uppercut: { words: 'uppercut|upper cut|shoryuken|rising punch|launcher', delivery: 'melee', power: 4, charge: 0.2, title: 'Uppercut', effects: ['lift'] },
    kick: { words: 'kick|roundhouse|roundhouse kick|dropkick|drop kick|spin kick|flying kick|stomp|sweep|leg sweep|bicycle kick|axe kick|karate kick|front kick', delivery: 'melee', power: 3.5, charge: 0.2, title: 'Kick', effects: ['push'] },
    slap: { words: 'slap|smack down|backhand|face slap|high five', delivery: 'melee', power: 2, charge: 0.1, title: 'Slap', effects: ['confuse'] },
    headbutt: { words: 'headbutt|head butt|head bonk|skull bash|bonk', delivery: 'melee', power: 3.5, charge: 0.2, title: 'Headbutt', effects: ['stun'] },
    elbow: { words: 'elbow|knee|knee strike|elbow drop|chop|karate chop|palm strike|palm|jab strike|poke|eye poke|tickle', delivery: 'melee', power: 3, charge: 0.15, title: 'Strike' },
    combo: { words: 'combo|flurry|barrage|rapid punches|thousand fists|ora ora|muda|hundred punches|beat down|beatdown|pummel|fury|kung fu combo|one inch punch', delivery: 'melee', power: 5.5, charge: 0.35, title: 'Combo', dmg: 1.05, maxCount: 12 },
    bite: { words: 'bite|chomp|nibble|gnaw|fang|fangs|jaws', delivery: 'melee', power: 3, charge: 0.15, title: 'Bite', effects: ['drain'] },
    claw: { words: 'claw|claws|scratch|swipe|maul|talon|talons|rake|wolverine claws', delivery: 'melee', power: 3.5, charge: 0.15, title: 'Claw' },
    tackle: { words: 'tackle|body slam|shoulder charge|spear tackle|ram|bodycheck|body check|charge at|run into|dash attack|rush|bull rush|stampede charge|cannonball', delivery: 'charge', power: 4.5, charge: 0.25, title: 'Tackle', effects: ['push'] },
    grab: { words: 'grab|grapple|throw them|suplex|piledriver|choke slam|chokeslam|bear hug|wrestle|wrestling|headlock|judo throw|body throw|pick up|yeet them', delivery: 'melee', power: 4.5, charge: 0.3, title: 'Grapple', effects: ['stun'] },
    slam: { words: 'ground pound|ground slam|smash|crush down|elbow drop from|belly flop|butt slam|meteor slam|hulk smash|stomp down|pound', element: 'force', delivery: 'area', power: 5, charge: 0.4, title: 'Smash', effects: ['stun'], origin: 'above' },
    // --- weapons ---
    blade: { words: 'sword|blade|katana|slash|slice|cut|dagger|knife|sabre|saber|lightsaber|light saber|cutlass|rapier|machete|scimitar|claymore|excalibur|sword slash|cleave|stab|lunge|parry strike|backstab|back stab|stab in the back|sneak attack|assassinate|assassination', delivery: 'melee', power: 4.5, charge: 0.25, title: 'Slash', effects: [] },
    hammer: { words: 'hammer|mallet|mjolnir|warhammer|sledgehammer|club|mace|bat|baseball bat|frying pan|pan|crowbar|stick|staff|bo staff|nunchucks|nunchuck', delivery: 'melee', power: 5, charge: 0.35, title: 'Hammer', effects: ['stun'] },
    axe: { words: 'axe|battle axe|scythe|halberd|glaive|sickle|reaper', delivery: 'melee', power: 5, charge: 0.35, title: 'Axe' },
    whip: { words: 'whip|lash|chain|chains|rope|lasso|tentacle whip|flail|grapple hook|grappling hook|hook shot', delivery: 'beam', power: 4, charge: 0.25, title: 'Whip', effects: ['pull'], dmg: 0.9 },
    spear: { words: 'spear|javelin|lance|trident|pike|harpoon|pitchfork', delivery: 'projectile', power: 4.5, charge: 0.3, title: 'Spear', subjectSlot: false },
    // --- projectiles ---
    orb: { words: 'ball|orb|sphere|bolt ball|fireball|energy ball|spirit bomb|blast ball|globe|bubble shot|rasengan|hadouken|shot|projectile|bullet|pellet|cannon|cannonball shot|glob|blob|wad|throwing star', delivery: 'projectile', power: 4, charge: 0.3, title: 'Orb' },
    bolt: { words: 'bolt|zap bolt|lightning bolt|thunderbolt strike|smite|strike down|thunder strike', element: 'lightning', delivery: 'rain', power: 5, charge: 0.35, title: 'Bolt', origin: 'sky', maxCount: 6 },
    arrow: { words: 'arrow|arrows|bow|crossbow|bolt arrow|dart|darts|needle|needles|quill|quills|blowdart|sniper|snipe', delivery: 'projectile', power: 3.5, charge: 0.3, title: 'Arrow', maxCount: 12 },
    shards: { words: 'shards|spikes|spike|icicles|thorn shot|shard storm|splinters|kunai|shuriken|ninja star|ninja stars|razor|razors|blades flying|flechette|nails|tacks|pins|darts storm|confetti', delivery: 'projectile', power: 4, charge: 0.3, title: 'Shards', maxCount: 12 },
    missile: { words: 'missile|missiles|rocket|rockets|torpedo|rpg|bazooka|homing missile|icbm|launcher|firework rocket|bottle rocket|rocket launcher', element: 'explosive', delivery: 'projectile', power: 6, charge: 0.55, title: 'Missile', effects: ['push'], maxCount: 8 },
    bomb: { words: 'bomb|bombs|grenade|grenades|mine|landmine|dynamite stick|tnt barrel|sticky bomb|bomb throw|water balloon|balloon|cherry bomb', element: 'explosive', delivery: 'projectile', power: 5.5, charge: 0.45, title: 'Bomb', effects: ['push'], arc: true, maxCount: 6 },
    disc: { words: 'disc|disk|frisbee|boomerang|chakram|saw blade|sawblade|buzzsaw|yo yo|yoyo|ring blade|shield throw|captain shield', delivery: 'projectile', power: 4, charge: 0.3, title: 'Disc' },
    // --- beams ---
    beam: { words: 'beam|laser|lazer|ray|kamehameha|kamehame|hyper beam|death ray|eye laser|eye lasers|laser eyes|lazer eyes|energy beam|mega beam|ion cannon|particle beam|solar beam|charged beam|blaster|laser gun|ray gun|phaser|zapper|freeze ray|shrink ray', delivery: 'beam', power: 6, charge: 0.55, title: 'Beam' },
    breath: { words: 'breath|breathe|breathes|breathing|flamethrower|spit|spray|hose|fire hose|exhale|sneeze|burp|cough|vomit|puke|blow out|dragon breath', delivery: 'beam', power: 5, charge: 0.4, title: 'Breath', dmg: 0.95 },
    // --- areas on the opponent ---
    explosion: { words: 'explosion|explode|nova|supernova|big bang|detonation|kaboom|blast zone|burst|implosion|blow up|blowup|self destruct|mushroom cloud|eruption blast', element: 'explosive', delivery: 'area', power: 6.5, charge: 0.6, title: 'Explosion', effects: ['push'] },
    shockwave: { words: 'shockwave|shock wave|ring|pulse|sonic boom|wave pulse|stomp wave|clap|thunderclap|thunder clap|roar wave|airwave|emp|pulse wave|force push|push away|repulse', delivery: 'wave', power: 4.5, charge: 0.35, title: 'Shockwave', effects: ['push'] },
    storm: { words: 'storm|thunderstorm|rain cloud|raincloud|hailstorm|lightning storm|tempest|monsoon|weather|cloud burst|acid rain cloud', element: 'lightning', delivery: 'rain', power: 6.5, charge: 0.65, title: 'Storm', origin: 'sky', maxCount: 10 },
    cage: { words: 'cage|trap|prison|jail|bars|box them|ice block|freeze them|entomb|encase|seal|imprison|bind|binding|net|web|spider web|handcuffs|restrain|lock up|snare|bubble trap|coffin', delivery: 'area', power: 5, charge: 0.5, title: 'Trap', effects: ['stun'], dmg: 0.6 },
    curse: { words: 'curse|hex|jinx|voodoo|spell on|bad luck|doom spell|cursed mark|enchant|polymorph|turn them into|transform them|shrink them|frog them|make them|hypnotize them', element: 'shadow', delivery: 'area', power: 4.5, charge: 0.5, title: 'Curse', effects: ['weaken'], dmg: 0.7 },
    gravitywell: { words: 'gravity well|gravity field|crush field|gravity crush|pull field|tractor beam|magnet pull|levitate them|float them|lift them|throw them up|launch them|telekinesis throw', element: 'gravity', delivery: 'area', power: 6, charge: 0.55, title: 'Gravity Well', effects: ['lift'] },
    timestop: { words: 'time stop|stop time|freeze time|za warudo|the world|pause|pause button|time freeze|slow time|rewind time|time warp', element: 'time', delivery: 'area', power: 7, charge: 0.7, title: 'Time Stop', effects: ['stun', 'slow'], dmg: 0.5 },
    // --- from the sky ---
    meteor: { words: 'meteor|meteors|meteorite|asteroid|comet|comets|falling star|shooting star|moon drop|drop the moon|planet|meteor shower|orbital strike|satellite|space rock|airstrike|air strike|nuke from|bombing run|carpet bomb', element: 'cosmic', delivery: 'rain', power: 7.5, charge: 0.9, title: 'Meteor', origin: 'sky', maxCount: 8, effects: ['stun'] },
    rain: { words: 'rain|raining|rain down|shower|downpour|drop|drops|fall from|falling|hail of|avalanche of|it rains|make it rain|pour', delivery: 'rain', power: 5, charge: 0.5, title: 'Rain', origin: 'sky', subjectSlot: true, maxCount: 12 },
    // --- from the ground ---
    pillar: { words: 'pillar|pillars|column|eruption|erupt|geyser|volcano|spike up|stone spike|rock spike|earth spike|rising rock|ground spike|wall slam|uprising|tower|obelisk|stalagmite|monolith', element: 'earth', delivery: 'ground', power: 5.5, charge: 0.45, title: 'Pillar', effects: ['lift'] },
    quake: { words: 'earthquake|quake|tremor|fissure|crack|split the ground|sinkhole|tectonic|seismic|landslide|rockslide|ground shake|shake the ground', delivery: 'ground', power: 6, charge: 0.6, title: 'Quake', element: 'earth', effects: ['stun'] },
    vines: { words: 'vines|roots|tentacles|tentacle|grab from ground|hands from the ground|zombie hands|kraken arms|seaweed|vine whip|thorn vines|beanstalk|tree attack', delivery: 'ground', power: 5, charge: 0.45, title: 'Vines', effects: ['stun', 'slow'] },
    // --- vortexes ---
    blackhole: { words: 'black hole|blackhole|singularity|wormhole|event horizon|vortex|portal|rift|void portal|dimension rift|warp hole|sucky hole|vacuum cleaner|suck them in|suction', delivery: 'vortex', power: 8.5, charge: 1.0, title: 'Black Hole', element: 'void', effects: ['pull'] },
    tornado: { words: 'tornado|tornados|tornadoes|twister|cyclone|whirlwind|hurricane|typhoon|spin|spinning|whirlpool|maelstrom|vortex wind|dust devil|fire tornado|firenado|sharknado', element: 'wind', delivery: 'vortex', power: 6, charge: 0.6, title: 'Tornado', effects: ['lift'] },
    // --- waves across the floor ---
    wave: { words: 'wave|tsunami|tidal wave|flood|avalanche|stampede|wall of|surge|torrent|mudslide|lava flow|sea of|ocean of|river of|wave of', element: 'water', delivery: 'wave', power: 6.5, charge: 0.6, title: 'Wave', effects: ['push'] },
    // --- creatures & objects ---
    summon: { words: 'summon|summons|call|calls|call forth|unleash|release|conjure|spawn|send|sends|bring|bring out|army of|horde|horde of|pack of|swarm|swarm of|legion|minions|pet|pets|companion|familiar|clone attack|clones', delivery: 'summon', power: 5, charge: 0.55, title: 'Summon', subjectSlot: true, maxCount: 12 },
    throw: { words: 'throw|throws|toss|tosses|hurl|hurls|chuck|chucks|yeet|yeets|launch|launches|fling|flings|pitch|lob|catapult|slingshot|kick a|drop a|drops a|fire a', delivery: 'throw', power: 4.5, charge: 0.4, title: 'Throw', subjectSlot: true, arc: true, maxCount: 12 },
    charge: { words: 'drive|drives|ride|rides|riding|crash|crash into|run over|ram into|bulldoze|steamroll|car crash|drive into|fly into|dive bomb|divebomb|nosedive|kamikaze', delivery: 'charge', power: 6, charge: 0.5, title: 'Crash', subjectSlot: true, effects: ['push'] },
    transform: { words: 'become|becomes|turn into|turns into|transform|transforms|transform into|shapeshift|morph|morph into|evolve|evolve into|mega evolve|super saiyan|go super|hulk out|power form|final form|ultra instinct|bankai|beast mode|titan form|giant form', delivery: 'self', role: 'buff', power: 6, charge: 0.8, title: 'Transform', subjectSlot: true },
    // --- defence ---
    shield: { words: 'shield|shields|barrier|force field|forcefield|protect|protection|guard|block|blocks|blocking|defend|defense|defence|bubble shield|ward|safe|protego|umbrella|parry|deflect', delivery: 'self', role: 'defend', power: 4, charge: 0.12, title: 'Shield', duration: 2.2 },
    wall: { words: 'wall|walls|fortress|fort|castle wall|rampart|bunker|great wall|brick wall|stone wall|ice wall|fire wall|firewall|blockade|bulwark|pillow fort|cover|hide behind', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Wall', duration: 2.6 },
    dome: { words: 'dome|cocoon|shell|igloo|bunker dome|snow globe|hamster ball|safe room|panic room|vault', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Dome', duration: 2.8 },
    armor: { words: 'armor|armour|helmet|plate armor|iron skin|stone skin|steel skin|diamond skin|exoskeleton|power armor|iron man suit|suit up|mech suit|harden|tough|toughen|invincible|invulnerable|immortal|cant be hurt|god mode|unbreakable', delivery: 'self', role: 'defend', power: 6, charge: 0.3, title: 'Armor', duration: 3.4 },
    reflect: { words: 'reflect|reflects|mirror|mirrors|bounce back|send it back|return to sender|counter|counters|counter attack|counterattack|reverse|uno reverse|reverse card|rebound|ricochet|parry back|deflect back|rubber|nope', delivery: 'self', role: 'defend', power: 5, charge: 0.12, title: 'Reflect', duration: 1.4, reflect: true },
    dodge: { words: 'dodge|dodges|evade|evades|duck|jump|jumps|leap|roll|backflip|flip|sidestep|side step|matrix dodge|bullet time|run away|escape|hide|move away|avoid|jump away|fly up|fly away|zoom away', delivery: 'self', role: 'defend', power: 3, charge: 0.05, title: 'Dodge', duration: 0.9, evade: true },
    teleport: { words: 'teleport|teleports|blink|warp|phase|phase out|vanish|disappear|invisible|invisibility|go invisible|turn invisible|shadow step|instant transmission|apparate|beam me up|intangible|ghost through|phase through', delivery: 'self', role: 'defend', power: 4.5, charge: 0.1, title: 'Teleport', duration: 1.2, evade: true },
    absorb: { words: 'absorb|absorbs|eat it|eat the attack|swallow|soak up|consume|devour the attack|sponge|nullify|cancel|negate|dispel|erase|delete', delivery: 'self', role: 'defend', power: 5.5, charge: 0.2, title: 'Absorb', duration: 1.8 },
    decoy: { words: 'decoy|clone|clones of me|shadow clone|shadow clones|doppelganger|copy myself|hologram|illusion of me|body double|substitute|substitution', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Decoy', duration: 2.2, evade: true },
    counter: { words: 'counter punch|counterpunch|counter kick|riposte|parry and strike|punch back|hit back|strike back|fight back|kick back|catch and throw|perfect parry', delivery: 'self', role: 'defend', power: 4.5, charge: 0.08, title: 'Counter', duration: 1.0, evade: true, counter: true },
    guardian: { words: 'bodyguard|bodyguards|guardian|protector|meat shield|take the hit|tank the hit|human shield', delivery: 'self', role: 'defend', power: 5, charge: 0.12, title: 'Guardian', duration: 2.6 },
    // --- healing / buffs ---
    heal: { words: 'heal|heals|healing|cure|medicine|potion|health|health potion|regenerate|regeneration|regen|restore|recover|bandage|first aid|medkit|band aid|revive|rest|nap time|eat|snack|drink potion|healthy|life|phoenix down|senzu bean|hospital|doctor|respawn|respawning|respawned', delivery: 'self', role: 'heal', power: 4, charge: 0.6, title: 'Heal' },
    powerup: { words: 'power up|powerup|charge up|rage|enrage|berserk|fury mode|focus|meditate|pump up|hype|hype up|boost|buff|level up|upgrade|super mode|mega mode|kaioken|overdrive|adrenaline|steroids|spinach|star power|super star|mushroom|training|warm up|stretch|flex|scream louder', delivery: 'self', role: 'buff', power: 5, charge: 0.7, title: 'Power Up' },
    grow: { words: 'grow|get bigger|giant mode|enlarge|supersize|huge me|grow huge|titan|mega size|grow big', delivery: 'self', role: 'buff', power: 5.5, charge: 0.7, title: 'Grow' },
  };

  // ---------------- NEW FORMS (Marshall: "make around 100 more moves") ----------------
  // Named special moves, each with its own animation in moves.js (registered there with FX('key', ...)).
  // They use the same deliveries / roles as the forms above, so old clients and the room server stay compatible.
  // `pri`: a named special move beats a generic shape word in the same text ("summon an ARMY OF SKELETONS").
  // A word listed here is removed from the older forms above, so the special move owns it.
  const NEW_FORMS = {
    // --- melee specials ---
    dragonfist: { words: 'dragon fist|dragon fists|fist of the dragon|dragon palm|dragon strike|dragon fist punch|rising dragon fist', delivery: 'melee', power: 5, charge: 0.25, title: 'Dragon Fist', effects: ['push'] },
    tornadokick: { words: 'spinning tornado kick|tornado kick|hurricane kick|helicopter kick|whirlwind kick|cyclone kick|tatsumaki|tatsumaki senpukyaku|spinning tornado kicks|tornado kicks', delivery: 'melee', power: 5, charge: 0.25, title: 'Tornado Kick', effects: ['push'], element: 'wind' },
    elbowdrop: { words: 'elbow drop from the sky|flying elbow drop|sky elbow|elbow drop from above|peoples elbow|elbow drop|diving elbow|top rope elbow|elbow drop from the top rope', delivery: 'melee', power: 5.5, charge: 0.35, title: 'Elbow Drop', effects: ['stun'] },
    knifehands: { words: 'rapid knife hands|knife hands|knife hand chops|chop frenzy|rapid chops|chop chop chop|karate chops|ninja chops|hand blades', delivery: 'melee', power: 4.5, charge: 0.2, title: 'Knife Hands', dmg: 1.0 },
    bearhug: { words: 'bear hug|bearhug|crushing hug|crush hug|bear squeeze|big squeeze|death hug|squeeze hug|hug of doom', delivery: 'melee', power: 4.5, charge: 0.3, title: 'Bear Hug', effects: ['stun'] },
    judoflip: { words: 'judo flip|judo throw|shoulder throw|seoi nage|flip him|flip her|flip them|flip him over|hip toss|over the shoulder throw|aikido throw', delivery: 'melee', power: 4.5, charge: 0.25, title: 'Judo Flip', effects: ['stun'] },
    tailwhip: { words: 'tail whip|tail swipe|tail slap|tail attack|tail smack|tail sweep|dragon tail|lizard tail|monkey tail', delivery: 'melee', power: 4, charge: 0.2, title: 'Tail Whip', effects: ['push'] },
    drillpunch: { words: 'drill punch|drill fist|drill arm|spinning drill punch|drill break|giga drill|drill hand|power drill punch|drill attack', delivery: 'melee', power: 5.5, charge: 0.3, title: 'Drill Punch', effects: ['weaken'] },
    piledriver: { words: 'piledriver|pile driver|tombstone piledriver|spike piledriver|power bomb|powerbomb', delivery: 'melee', power: 6, charge: 0.4, title: 'Piledriver', effects: ['stun'] },
    hundredslap: { words: 'hundred hand slap|hundred slaps|thousand slaps|slap frenzy|slap barrage|slap combo|slappy slaps|infinite slaps|million slaps|slap slap slap', delivery: 'melee', power: 5, charge: 0.3, title: 'Hundred Slaps', effects: ['confuse'], dmg: 0.95 },
    lightningjab: { words: 'lightning jab|thunder jab|flash jab|zap jab|lightning fast jab|blitz jab|lightning punch|lightning fist|thunder punch|thunder fist', delivery: 'melee', power: 4.5, charge: 0.12, title: 'Lightning Jab', element: 'lightning' },
    rocketknee: { words: 'rocket knee|flying knee|jet knee|knee rocket|rocket kick|jetpack knee|turbo knee|booster kick', delivery: 'melee', power: 5, charge: 0.25, title: 'Rocket Knee', effects: ['push'], element: 'explosive' },
    cartwheelkick: { words: 'cartwheel kick|capoeira|capoeira kick|flip kick|backflip kick|somersault kick|flash kick|front flip kick|gymnastics kick', delivery: 'melee', power: 4.5, charge: 0.2, title: 'Cartwheel Kick', effects: ['lift'] },
    wolfclaw: { words: 'wolf claw combo|wolf claws|wolf claw|wolf fang fist|wolf combo|feral claws|beast claws|werewolf claws|wolf slash', delivery: 'melee', power: 5, charge: 0.25, title: 'Wolf Claws', dmg: 1.05 },
    vampirebite: { words: 'vampire bite|vampire fangs|dracula bite|blood bite|bite their neck|bite his neck|vampire kiss|count dracula bite|fang bite', delivery: 'melee', power: 4.5, charge: 0.25, title: 'Vampire Bite', effects: ['drain'], element: 'blood_moon' },
    // --- projectile specials ---
    spiritbomb: { words: 'spirit bomb|genki dama|genkidama|giant energy ball|super spirit bomb|mega spirit bomb|spirit ball|ball of energy from everyone', delivery: 'projectile', power: 8, charge: 0.9, title: 'Spirit Bomb', element: 'energy', effects: ['push'] },
    chainlightning: { words: 'chain lightning|lightning chain|arc lightning|forked lightning|lightning arc|chain zap|chain shock|jumping lightning', delivery: 'projectile', power: 5.5, charge: 0.35, title: 'Chain Lightning', element: 'lightning' },
    bouncingball: { words: 'bouncing ball|bouncy ball|bouncy balls|super ball|rubber ball|dodgeball|dodge ball|bounce ball|bouncing balls|kickball', delivery: 'projectile', power: 4, charge: 0.25, title: 'Bouncy Ball', effects: ['confuse'] },
    boomerangstorm: { words: 'boomerang storm|boomerang barrage|boomerang swarm|boomerang tornado|boomerangs everywhere|boomerang army|five boomerangs|boomerang volley', delivery: 'projectile', power: 5.5, charge: 0.35, title: 'Boomerang Storm' },
    hominghearts: { words: 'homing hearts|heart missiles|love missiles|heart barrage|heart shot|hearts attack|love arrows|cupid arrows|cupid arrow|heart bullets|love bullets', delivery: 'projectile', power: 4.5, charge: 0.3, title: 'Homing Hearts', element: 'love', effects: ['confuse'] },
    paperplanes: { words: 'paper airplane squadron|paper airplanes|paper airplane|paper planes|paper plane squadron|paper jet squadron|paper jets|origami planes|paper plane army', delivery: 'projectile', power: 4, charge: 0.3, title: 'Paper Squadron', element: 'paper' },
    ricochetlaser: { words: 'ricochet laser|bouncing laser|laser ricochet|bank shot laser|trick shot laser|bounce laser|pinball laser|ricochet shot|trick shot', delivery: 'projectile', power: 5, charge: 0.3, title: 'Ricochet Laser', element: 'plasma' },
    snowballgatling: { words: 'snowball gatling|snowball machine gun|snowball minigun|snowball barrage|snowball volley|snowball cannon|snowball storm|rapid snowballs|snowball spam', delivery: 'projectile', power: 5, charge: 0.35, title: 'Snowball Gatling', element: 'snow', effects: ['slow'] },
    fireserpent: { words: 'fire serpent|fire snake|flame serpent|flame snake|serpent of fire|snake of fire|snake of flames|fire worm|flame dragon serpent|burning snake', delivery: 'projectile', power: 6, charge: 0.45, title: 'Fire Serpent', element: 'fire' },
    poisondarts: { words: 'poison dart volley|dart volley|blowgun volley|toxic darts|venom darts|poison darts|blowgun|blow gun|dart fan|needle volley', delivery: 'projectile', power: 4.5, charge: 0.3, title: 'Dart Volley', element: 'poison' },
    gooshot: { words: 'sticky goo shot|goo shot|goo blast|slime shot|sticky shot|goo cannon|glue gun|glue shot|goo ball|splat shot|slime blast', delivery: 'projectile', power: 4, charge: 0.3, title: 'Goo Shot', element: 'slime', effects: ['slow'] },
    bubblebarrage: { words: 'bubble barrage|bubble blast|bubble storm|bubble machine gun|bubble volley|bubble spam|bubble gun|bubble blaster|bubble burst attack', delivery: 'projectile', power: 4.5, charge: 0.3, title: 'Bubble Barrage', element: 'bubble' },
    shurikenspiral: { words: 'shuriken spiral|shuriken storm|ninja star storm|shuriken tornado|spiral shuriken|shuriken barrage|shuriken swarm|ninja star barrage|giant shuriken', delivery: 'projectile', power: 5, charge: 0.3, title: 'Shuriken Spiral', element: 'metal' },
    plasmarings: { words: 'plasma rings|plasma ring|energy rings|ring blast|halo rings|ring shot|donut blast|ring toss|hoop blast|ring cannon', delivery: 'projectile', power: 5, charge: 0.35, title: 'Plasma Rings', element: 'plasma' },
    sonicdisc: { words: 'sonic disc|sound disc|sonic saw|vinyl blast|record throw|cd throw|sonic boomerang|music disc|dj scratch|record scratch', delivery: 'projectile', power: 4.5, charge: 0.3, title: 'Sonic Disc', element: 'sound' },
    inkblast: { words: 'ink blast|ink splash|squid ink|octopus ink|ink shot|spray ink|ink cloud|ink bomb|splatoon', delivery: 'projectile', power: 4, charge: 0.25, title: 'Ink Blast', element: 'shadow', effects: ['blind'] },
    // --- beam specials ---
    prismbeam: { words: 'prism beam|prism ray|prism laser|refraction beam|crystal beam|split beam|prism blast|light prism', delivery: 'beam', power: 6.5, charge: 0.5, title: 'Prism Beam', element: 'crystal' },
    rainbowbeam: { words: 'rainbow beam|rainbow ray|rainbow laser|rainbow blast|taste the rainbow|nyan beam|nyan cat beam|rainbow cannon|rainbow road beam', delivery: 'beam', power: 6, charge: 0.5, title: 'Rainbow Beam', element: 'rainbow' },
    solarflare: { words: 'solar flare|sun flare|solar blast|sun laser|solar flare beam|sun beam blast|sunburst|sun burst|solar cannon|ray of the sun', delivery: 'beam', power: 7, charge: 0.6, title: 'Solar Flare', element: 'light', effects: ['blind'] },
    twinbeams: { words: 'twin beams|twin beam|double beam|dual beams|double laser|double lasers|twin lasers|crossing beams|cross beams|x beam|x laser', delivery: 'beam', power: 6.5, charge: 0.55, title: 'Twin Beams' },
    spiralbeam: { words: 'spiral beam|spiral ray|helix beam|corkscrew beam|dna beam|twisting beam|spiral laser|swirl beam|twister beam', delivery: 'beam', power: 6.5, charge: 0.55, title: 'Spiral Beam' },
    deathstare: { words: 'death stare|evil stare|stare of doom|glare of death|deadly glare|menacing stare|stare him down|stare them down|menacing|evil eye beam', delivery: 'beam', power: 5.5, charge: 0.45, title: 'Death Stare', element: 'shadow', effects: ['weaken'] },
    drillbeam: { words: 'drill beam|drill laser|corkscrew drill|piercing drill beam|drill ray|boring beam|tunnel beam|piercing beam', delivery: 'beam', power: 6.5, charge: 0.55, title: 'Drill Beam', effects: ['weaken'] },
    icebeam: { words: 'ice beam|frozen path|freezing beam|frost beam|cryo beam|ice ray|frost ray|blizzard beam|cold beam|frozen beam', delivery: 'beam', power: 6, charge: 0.5, title: 'Ice Beam', element: 'ice' },
    gravitybeam: { words: 'gravity beam|gravity ray|graviton beam|heavy beam|weight beam|gravity laser|crush beam|pull beam', delivery: 'beam', power: 6, charge: 0.5, title: 'Gravity Beam', element: 'gravity', effects: ['pull'] },
    // --- area specials ---
    sakurastorm: { words: 'sakura storm|cherry blossom storm|petal storm|blossom storm|flower storm|sakura blizzard|senbonzakura|thousand cherry blossoms|petal tornado|flower whirlwind', delivery: 'area', power: 6, charge: 0.55, title: 'Sakura Storm', element: 'flower' },
    blizzarddome: { words: 'blizzard dome|blizzard|snow dome storm|whiteout|frozen dome|ice storm dome|snow globe storm|polar vortex|winter storm dome', delivery: 'area', power: 6.5, charge: 0.6, title: 'Blizzard Dome', element: 'snow', effects: ['slow', 'freeze'] },
    lavageysers: { words: 'lava geyser field|lava geysers|lava geyser|geyser field|magma geysers|lava fountains|volcano field|lava vents|magma vents|fire geysers', delivery: 'ground', power: 6.5, charge: 0.6, title: 'Lava Geysers', element: 'lava' },
    poisonfog: { words: 'poison fog|toxic fog|poison cloud|toxic cloud|stink cloud|gas cloud|fart cloud|smog cloud|poison mist|toxic mist|stinky fog', delivery: 'area', power: 5, charge: 0.5, title: 'Poison Fog', element: 'poison' },
    glitchzone: { words: 'glitch zone|glitch field|glitch area|error zone|corrupted zone|lag zone|404 zone|glitch trap|blue screen|corrupt them|glitch storm', delivery: 'area', power: 6, charge: 0.55, title: 'Glitch Zone', element: 'digital' },
    discoball: { words: 'disco ball|disco ball dance off|dance off|dance battle|disco party|disco fever|boogie|boogie down|disco inferno|dance floor', delivery: 'area', power: 5, charge: 0.5, title: 'Disco Ball', element: 'rainbow', effects: ['confuse'] },
    magneticpulse: { words: 'magnetic pulse|magnet pulse|em pulse|electromagnetic pulse|magnetic blast|magnetic field blast|polarity pulse|magnet blast|magnetic wave', delivery: 'area', power: 5.5, charge: 0.5, title: 'Magnetic Pulse', element: 'magnet' },
    holycross: { words: 'holy cross|cross of light|grand cross|holy symbol|divine cross|light cross|cross of heaven|holy smite|divine smite', delivery: 'area', power: 6.5, charge: 0.6, title: 'Holy Cross', element: 'light' },
    spikecage: { words: 'spike cage|spiked cage|iron maiden|thorn cage|cage of spikes|spike prison|spike trap|spiky cage|cage of thorns', delivery: 'area', power: 5.5, charge: 0.5, title: 'Spike Cage', element: 'metal', effects: ['stun'], dmg: 0.85 },
    mirrormaze: { words: 'mirror maze|hall of mirrors|mirror prison|mirror room|mirror trap|funhouse mirrors|fun house mirrors|mirror labyrinth|maze of mirrors', delivery: 'area', power: 5.5, charge: 0.5, title: 'Mirror Maze', element: 'crystal', effects: ['confuse'] },
    gravityflip: { words: 'gravity flip|flip gravity|upside down|reverse gravity|turn gravity off|gravity off|zero g flip|flip the world|turn the world upside down', delivery: 'area', power: 6, charge: 0.55, title: 'Gravity Flip', element: 'gravity', effects: ['lift'] },
    quakerings: { words: 'earthquake rings|quake rings|seismic rings|ground ripples|ripple quake|ground ripple|earth ripple|stone ripples|ripple stomp', delivery: 'ground', power: 6, charge: 0.55, title: 'Quake Rings', element: 'earth', effects: ['stun'] },
    starfall: { words: 'starfall|star fall|falling stars|star rain|shooting star storm|starstorm|star storm|star shower|rain of stars|stars from the sky', delivery: 'rain', power: 6.5, charge: 0.65, title: 'Starfall', element: 'cosmic', origin: 'sky', maxCount: 12 },
    eclipse: { words: 'solar eclipse|eclipse|lunar eclipse|total eclipse|blot out the sun|block out the sun|eclipse blast|dark sun', delivery: 'area', power: 7, charge: 0.7, title: 'Eclipse', element: 'shadow', effects: ['blind'] },
    fireworkshow: { words: 'firework show|fireworks show|firework finale|fireworks finale|fireworks display|firework display|grand finale|new years fireworks|fourth of july', delivery: 'area', power: 6, charge: 0.55, title: 'Firework Show', element: 'explosive' },
    flashbang: { words: 'flashbang|flash bang|flash grenade|stun grenade|blinding flash|flash bomb|camera flash bomb|paparazzi flash', delivery: 'area', power: 4, charge: 0.25, title: 'Flashbang', element: 'light', effects: ['blind', 'stun'], dmg: 0.6 },
    sizeswap: { words: 'size swap|swap sizes|switch sizes|shrink swap|size switch|big me small you|grow me shrink you|body swap size', delivery: 'area', power: 5, charge: 0.45, title: 'Size Swap', element: 'psychic', effects: ['shrink'], dmg: 0.7 },
    // --- summon specials ---
    skeletonarmy: { words: 'army of skeletons|summon an army of skeletons|summon a skeleton army|skeleton army|skeleton horde|undead army|army of the dead|raise the skeletons|skeleton warriors|skeleton squad|spooky scary skeletons', delivery: 'summon', power: 6, charge: 0.6, title: 'Skeleton Army', element: 'ghost' },
    kraken: { words: 'kraken tentacles|tentacles from the floor|kraken arms|giant tentacles|octopus arms|squid tentacles|tentacle attack|tentacle slam|release the tentacles', delivery: 'ground', power: 6.5, charge: 0.6, title: 'Kraken', element: 'water', effects: ['stun'] },
    phoenixdive: { words: 'phoenix dive|phoenix strike|firebird dive|phoenix dive bomb|phoenix swoop|phoenix flame dive|phoenix attack|phoenix rising', delivery: 'summon', power: 7, charge: 0.7, title: 'Phoenix Dive', element: 'fire' },
    hydra: { words: 'hydra|hydra heads|three headed dragon|multi headed dragon|hydra bite|nine headed serpent|three headed snake|many heads', delivery: 'summon', power: 6.5, charge: 0.6, title: 'Hydra', element: 'poison' },
    mechfist: { words: 'mech suit fist|mech fist|giant robot fist|robot fist|mecha punch|giant mech punch|robot punch|mech punch|iron giant fist', delivery: 'summon', power: 6.5, charge: 0.55, title: 'Mech Fist', element: 'metal', effects: ['push'] },
    skyhand: { words: 'giant hand from the sky|hand from the sky|hand of god|god hand|giant hand|divine hand|big hand slap|hand from above|giant finger flick', delivery: 'rain', power: 7, charge: 0.65, title: 'Hand of the Sky', origin: 'sky', element: 'light', effects: ['stun'], maxCount: 1 },
    ghostparade: { words: 'ghost parade|parade of ghosts|ghost march|spooky parade|haunted parade|ghost train|conga of ghosts|ghost conga|boo parade', delivery: 'summon', power: 5.5, charge: 0.5, title: 'Ghost Parade', element: 'ghost', effects: ['confuse'] },
    wolfpack: { words: 'wolf pack|wolfpack|pack hunt|wolves hunt|alpha pack|hunting pack|pack of hunting wolves|wolf ambush', delivery: 'summon', power: 6, charge: 0.55, title: 'Wolf Pack', element: 'force' },
    beehive: { words: 'beehive|bee hive|hive attack|angry hive|kick the beehive|hive swarm|hive mind swarm|smack the beehive', delivery: 'summon', power: 5.5, charge: 0.5, title: 'Bee Hive', element: 'nature', effects: ['poison'] },
    robotdrones: { words: 'robot drones|drone swarm|attack drones|drone army|quadcopters|robot drone|laser drones|drone squad|drones', delivery: 'summon', power: 6, charge: 0.55, title: 'Robot Drones', element: 'metal' },
    angelchoir: { words: 'angel choir|choir of angels|heavenly choir|angels sing|hallelujah|angel chorus|holy choir|angelic choir', delivery: 'summon', power: 6, charge: 0.6, title: 'Angel Choir', element: 'light', effects: ['stun'] },
    // --- wave / vortex / charge specials ---
    surfattack: { words: 'surf attack|surf the wave|ride a wave|ride the wave|surfboard slam|surfing attack|surf them|wave rider|surf up', delivery: 'wave', power: 6, charge: 0.55, title: 'Surf Attack', element: 'water', effects: ['push'] },
    galaxyspiral: { words: 'galaxy spiral|spiral galaxy|galaxy vortex|galaxy spin|galaxy swirl|milky way spiral|cosmic spiral|star vortex', delivery: 'vortex', power: 7.5, charge: 0.8, title: 'Galaxy Spiral', element: 'cosmic', effects: ['pull'] },
    spindash: { words: 'spin dash|spindash|rollout|roll out attack|rolling attack|curl into a ball|sonic spin|rolling thunder|ball roll|homing attack', delivery: 'charge', power: 5, charge: 0.3, title: 'Spin Dash', effects: ['push'] },
    // --- defence specials ---
    crystalfortress: { words: 'crystal fortress|crystal castle|diamond fortress|crystal walls|ice fortress|fortress of solitude|crystal citadel|gem fortress', delivery: 'self', role: 'defend', power: 6, charge: 0.25, title: 'Crystal Fortress', duration: 2.8, element: 'crystal' },
    bubbleprison: { words: 'water bubble|water bubble prison|bubble prison for myself|bubble myself|giant water bubble|water sphere|water orb shield|inside a bubble|bubble around me|water ball shield', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Water Bubble', duration: 2.4, element: 'water' },
    lavamoat: { words: 'lava moat|moat of lava|fire moat|ring of fire|circle of fire|fire ring|lava ring|moat|castle moat', delivery: 'self', role: 'defend', power: 5.5, charge: 0.25, title: 'Lava Moat', duration: 2.6, element: 'lava' },
    sandshield: { words: 'sand tornado shield|sand shield|sand vortex shield|dust devil shield|sand barrier|sand cocoon|sandstorm shield|sand armor', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Sand Shield', duration: 2.4, element: 'sand' },
    magnetrepel: { words: 'magnet repel field|repel field|magnetic shield|repulsor field|magnetic barrier|repel|repel it|repulsor|force push field', delivery: 'self', role: 'defend', power: 5, charge: 0.15, title: 'Repel Field', duration: 1.8, element: 'magnet', reflect: true },
    timebubble: { words: 'time slow bubble|time bubble|slow time bubble|time dome|slow motion bubble|stasis field|stasis bubble|time shield|chrono shield', delivery: 'self', role: 'defend', power: 5.5, charge: 0.2, title: 'Time Bubble', duration: 2.6, element: 'time' },
    bladewall: { words: 'spinning blade wall|blade wall|wall of blades|blade barrier|sword wall|spinning swords|sword shield|blade spin shield|sword barrier|blade storm shield', delivery: 'self', role: 'defend', power: 5.5, charge: 0.2, title: 'Blade Wall', duration: 2.2, element: 'metal' },
    angelwings: { words: 'angel wings|wings shield|wing shield|angel wing shield|wrap my wings|feather shield|wings of light|hide in my wings|wing wrap', delivery: 'self', role: 'defend', power: 5.5, charge: 0.2, title: 'Angel Wings', duration: 2.4, element: 'light' },
    leafarmor: { words: 'leaf armor|leaf armour|armor of leaves|leafy armor|bark skin|barkskin|plant armor|wood armor|tree armor|bark armor', delivery: 'self', role: 'defend', power: 5.5, charge: 0.25, title: 'Leaf Armor', duration: 3.0, element: 'nature' },
    bonewall: { words: 'bone wall|wall of bones|bone shield|skeleton wall|rib cage shield|ribcage|rib cage|bone cage|bone barrier', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Bone Wall', duration: 2.6, element: 'ghost' },
    umbrella: { words: 'giant umbrella|umbrella shield|big umbrella|umbrella|umbrellas|parasol|open umbrella|open an umbrella|umbrella block', delivery: 'self', role: 'defend', power: 4.5, charge: 0.12, title: 'Umbrella', duration: 2.2 },
    trampoline: { words: 'trampoline bounce back|trampoline|bounce pad|bouncy castle|boing|spring board|springboard|jump pad|bounce it back', delivery: 'self', role: 'defend', power: 5, charge: 0.15, title: 'Trampoline', duration: 1.5, reflect: true },
    smokebomb: { words: 'smoke bomb|smoke bombs|ninja smoke bomb|ninja smoke|smoke escape|ninja vanish|smoke and vanish|poof away|smoke screen escape|log substitution', delivery: 'self', role: 'defend', power: 4.5, charge: 0.08, title: 'Smoke Bomb', duration: 1.2, evade: true, element: 'smoke' },
    invisicloak: { words: 'invisibility cloak|cloak of invisibility|camouflage|camo|active camo|stealth mode|chameleon|cloak|cloaking device|stealth cloak', delivery: 'self', role: 'defend', power: 4.5, charge: 0.1, title: 'Invisibility Cloak', duration: 1.3, evade: true, element: 'psychic' },
    mirrorclone: { words: 'mirror clone|mirror clones|mirror copy|reflection clone|mirror image clone|mirror me|mirror twin|clone in the mirror', delivery: 'self', role: 'defend', power: 5, charge: 0.15, title: 'Mirror Clone', duration: 2.0, evade: true, element: 'crystal' },
    tinyme: { words: 'shrink myself|make myself tiny|make me tiny|tiny me|go tiny|become tiny|ant man|ant mode|turn tiny|mini mode', delivery: 'self', role: 'defend', power: 4.5, charge: 0.1, title: 'Tiny Me', duration: 1.4, evade: true, element: 'psychic' },
    // --- heals, buffs, utility ---
    timerewind: { words: 'time rewind|rewind time|rewind|undo|undo damage|go back in time|reverse time|ctrl z|control z|rewind the clock|turn back time', delivery: 'self', role: 'heal', power: 5, charge: 0.6, title: 'Time Rewind', element: 'time' },
    healingrain: { words: 'healing rain|rain of healing|healing shower|holy rain|life rain|regen rain|rain of life|healing cloud|healing drizzle', delivery: 'self', role: 'heal', power: 5, charge: 0.7, title: 'Healing Rain', element: 'water' },
    meditate: { words: 'meditation|meditate|meditating|inner peace|zen|zen mode|deep breath|breathe in|calm mind|yoga|om', delivery: 'self', role: 'heal', power: 4.5, charge: 0.7, title: 'Meditate', element: 'energy' },
    photosynthesis: { words: 'photosynthesis|sunbathe|sunbathing|soak up the sun|solar charge|sun bath|absorb sunlight|sun power heal', delivery: 'self', role: 'heal', power: 4.5, charge: 0.6, title: 'Photosynthesis', element: 'nature' },
    feast: { words: 'pizza party|feast|snack attack|eat a feast|buffet|banquet|picnic|all you can eat|food party|snack time|eat everything', delivery: 'self', role: 'heal', power: 5, charge: 0.7, title: 'Feast', element: 'candy' },
    secondwind: { words: 'second wind|catch my breath|get back up|shake it off|walk it off|tis but a scratch|its just a scratch|stand back up|i can do this all day', delivery: 'self', role: 'heal', power: 4.5, charge: 0.5, title: 'Second Wind', element: 'wind' },
    grouphug: { words: 'group hug|hug myself|self hug|warm hug|cuddle up|big hug|hug it out|need a hug|cozy blanket', delivery: 'self', role: 'heal', power: 4.5, charge: 0.6, title: 'Group Hug', element: 'love' },
    energydrink: { words: 'energy drink|sports drink|soda chug|chug a soda|power drink|caffeine|coffee|espresso|double espresso|sugar rush', delivery: 'self', role: 'buff', power: 5, charge: 0.45, title: 'Energy Drink', element: 'lightning' },
    battlecry: { words: 'battle cry|war cry|war shout|rally cry|warrior shout|kiai|war roar|battle roar|charge cry|for narnia|leeroy jenkins', delivery: 'self', role: 'buff', power: 5.5, charge: 0.5, title: 'Battle Cry', element: 'sound' },
    rageaura: { words: 'rage aura|anger aura|red aura|fury aura|angry aura|aura of rage|burning aura|rage mode aura', delivery: 'self', role: 'buff', power: 5.5, charge: 0.6, title: 'Rage Aura', element: 'fire' },
    berserk: { words: 'berserk|go berserk|berserk mode|frenzy|blood rage|unhinged|lose control|bloodlust mode|feral mode', delivery: 'self', role: 'buff', power: 6, charge: 0.6, title: 'Berserk', element: 'blood_moon' },
    speedboost: { words: 'speed boost|speed up|super speed|go fast|zoomies|run fast|gotta go fast|haste|speed mode|turbo mode|nitro boost', delivery: 'self', role: 'buff', power: 5, charge: 0.4, title: 'Speed Boost', element: 'wind' },
    luckyclover: { words: 'lucky clover|four leaf clover|good luck|lucky charm|lucky horseshoe|luck boost|feeling lucky|rabbits foot|jackpot', delivery: 'self', role: 'buff', power: 5, charge: 0.5, title: 'Lucky Charm', element: 'nature' },
    peptalk: { words: 'pep talk|cheerleader|cheer myself on|go team|motivation|believe in myself|you can do it|i believe|cheer up|hype squad', delivery: 'self', role: 'buff', power: 5, charge: 0.5, title: 'Pep Talk', element: 'rainbow' },
    thirdeye: { words: 'third eye|open my third eye|third eye open|minds eye|psychic focus|sixth sense|spidey sense|spider sense|future sight', delivery: 'self', role: 'buff', power: 5.5, charge: 0.55, title: 'Third Eye', element: 'psychic' },
  };

  // ---------------- SUBJECTS (creatures, people, objects) ----------------
  // arch: flyer walker swimmer serpent swarm giant humanoid object food vehicle building planet
  // A subject with no shape word is summoned (living) or thrown (objects). "become a X" transforms.
  const subjects = {
    dragon: { words: 'dragons|wyvern|drake|wyrm', emoji: '🐉', arch: 'flyer', element: 'fire', power: 7 },
    phoenix: { words: 'firebird', emoji: '🦅', colors: ['#ff5a00', '#ffcc00', '#ff2a00'], arch: 'flyer', element: 'fire', power: 6 },
    shark: { words: 'sharks|great white|megalodon|hammerhead', emoji: '🦈', arch: 'swimmer', element: 'water', power: 5, effect: 'drain' },
    trex: { words: 't rex|trex|tyrannosaurus|dinosaur|dinosaurs|dino|raptor|velociraptor|spinosaurus|triceratops|godzilla', emoji: '🦖', arch: 'walker', power: 6 },
    wolf: { words: 'wolves|werewolf|dire wolf', emoji: '🐺', arch: 'walker', power: 4 },
    bear: { words: 'bears|grizzly', emoji: '🐻', arch: 'walker', power: 5 },
    lion: { words: 'lions', emoji: '🦁', arch: 'walker', power: 4.5 },
    bee: { words: 'bees|bumblebee|killer bees|beehive|bee hive|hive|wasp nest|hornet nest|bee swarm', emoji: '🐝', arch: 'swarm', element: 'poison', power: 3, effect: 'poison' },
    bat: { words: 'bats|vampire bat', emoji: '🦇', arch: 'swarm', element: 'shadow', power: 3 },
    snake: { words: 'snakes|serpent|cobra|python|viper|anaconda|basilisk', emoji: '🐍', arch: 'serpent', element: 'poison', power: 4, effect: 'poison' },
    kraken: { words: 'octopus|squid|leviathan|sea monster', emoji: '🐙', arch: 'serpent', element: 'water', power: 7 },
    whale: { words: 'whales|blue whale|orca|killer whale', emoji: '🐋', arch: 'swimmer', element: 'water', power: 7 },
    eagle: { words: 'eagles|bird|birds', emoji: '🦅', arch: 'flyer', element: 'wind', power: 3.5 },
    spider: { words: 'spiders', emoji: '🕷️', arch: 'swarm', element: 'poison', power: 3, effect: 'slow' },
    ghost_s: { words: 'ghost army|spirits|ghosts|specter|banshee', emoji: '👻', arch: 'flyer', element: 'ghost', power: 4 },
    zombie: { words: 'zombies|undead|raise the dead|raise dead|zombie horde|horde of zombies', emoji: '🧟', arch: 'humanoid', element: 'poison', power: 4 },
    robot: { words: 'robots|mech|mecha|android|cyborg|terminator|transformer|gundam', emoji: '🤖', arch: 'humanoid', element: 'metal', power: 6 },
    ninja: { words: 'ninjas|assassin|assassins', emoji: '🥷', arch: 'humanoid', power: 4.5 },
    knight: { words: 'knights|soldier|soldiers|army|warrior|warriors|spartan|spartans|gladiator', emoji: '⚔️', arch: 'humanoid', element: 'metal', power: 5 },
    golem: { words: 'golems|giants|titans|colossus|monster|kaiju', emoji: '🗿', arch: 'giant', element: 'earth', power: 7 },
    alien: { words: 'aliens|ufo|ufos|martian|flying saucer', emoji: '👽', arch: 'flyer', element: 'cosmic', power: 5 },
    unicorn: { words: 'unicorns|pegasus', emoji: '🦄', arch: 'walker', element: 'rainbow', power: 4 },
    chicken: { words: 'chickens', emoji: '🐔', arch: 'walker', power: 2.5, effect: 'confuse' },
    cow: { words: 'cows', emoji: '🐄', arch: 'walker', power: 5, effect: 'push' },
    penguin: { words: 'penguins', emoji: '🐧', arch: 'walker', element: 'ice', power: 3 },
    gorilla: { words: 'gorillas|ape|apes|king kong', emoji: '🦍', arch: 'walker', power: 5 },
    frog: { words: 'frogs', emoji: '🐸', arch: 'walker', element: 'slime', power: 2.5 },
    crab: { words: 'crabs', emoji: '🦀', arch: 'walker', element: 'water', power: 3 },
    rat: { words: 'rats', emoji: '🐀', arch: 'swarm', power: 2.5 },
    dog: { words: 'dogs|puppy|puppies|doggo|pupper|golden retriever|chihuahua|pug|bulldog|hound|hounds|hellhound pup', emoji: '🐕', arch: 'walker', power: 3.5 },
    butterfly: { words: 'butterflies', emoji: '🦋', arch: 'swarm', element: 'rainbow', power: 2.5, effect: 'confuse' },
    angel: { words: 'angels|archangel|valkyrie|seraph', emoji: '👼', arch: 'flyer', element: 'light', power: 6 },
    demon: { words: 'demons', emoji: '👹', arch: 'humanoid', element: 'shadow', power: 6 },
    wizard: { words: 'wizards|mage|sorcerer|warlock|merlin|gandalf', emoji: '🧙', arch: 'humanoid', element: 'energy', power: 5 },
    pirate: { words: 'pirates|captain|buccaneer', emoji: '🏴‍☠️', arch: 'humanoid', power: 4 },
    clown: { words: 'clowns|jester|mime', emoji: '🤡', arch: 'humanoid', element: 'chaos', power: 3, effect: 'confuse' },
    // objects
    rock_o: { words: 'rock|rocks|stone|boulders|brick|bricks|boulder|pebble|pebbles', emoji: '🪨', arch: 'object', element: 'earth', power: 3 },
    anvil: { words: 'anvils|weight|ton|ten ton weight|iron weight', emoji: '⚒️', arch: 'object', power: 5, effect: 'stun' },
    car: { words: 'cars|racecar|race car|limo|golf cart', emoji: '🚗', arch: 'vehicle', element: 'metal', power: 6, effect: 'push' },
    plane: { words: 'planes|jet|jets|airplane|ufo ship', emoji: '✈️', arch: 'vehicle', element: 'metal', power: 6 },
    ship: { words: 'ships|titanic|yacht|pirate ship', emoji: '🚢', arch: 'vehicle', element: 'water', power: 6 },
    house: { words: 'houses|building|buildings|tower block|apartment building|office building', emoji: '🏠', arch: 'building', power: 7, effect: 'stun' },
    moon: { words: 'the moon|moons|planet|planets|earth planet|sun itself|star itself', emoji: '🌕', arch: 'planet', element: 'cosmic', power: 8 },
    banana: { words: 'bananas|banana peel', emoji: '🍌', arch: 'food', power: 2, effect: 'confuse' },
    pizza: { words: 'pizzas|slice of pizza', emoji: '🍕', arch: 'food', power: 2.5 },
    pie: { words: 'pies|cream pie|custard pie|orange fruit|meatball|noodles', emoji: '🥧', arch: 'food', power: 2.5, effect: 'blind' },
    tree_o: { words: 'trees|log|logs|tree trunk', emoji: '🌳', arch: 'object', element: 'nature', power: 4 },
    toilet: { words: 'toilets|bin', emoji: '🚽', arch: 'object', power: 3, effect: 'confuse' },
    chair: { words: 'chairs|computer screen|iphone|book bag', emoji: '🪑', arch: 'object', power: 3 },
    ball: { words: 'basketball|dodgeball|volleyball|bowling', emoji: '🏀', arch: 'object', power: 3 },
    lacrosse: { words: 'lacrosse|lacrosse ball|lacrosse stick|lax|hockey puck|puck|hockey stick', emoji: '🥍', arch: 'object', power: 3.5 },
    sword_o: { words: 'swords|knives|daggers|spears|axes', emoji: '🗡️', arch: 'object', element: 'metal', power: 4 },
    coin: { words: 'coins|money|cash|dollars|gold coins|diamonds|gems pile|treasure|bitcoin|vbucks|robux', emoji: '🪙', arch: 'object', element: 'gold', power: 3 },
    lego: { words: 'legos|lego brick|lego bricks|blocks|toy brick|toy bricks|building block', emoji: '🧱', arch: 'object', power: 3 },
    sock: { words: 'socks', emoji: '🧦', arch: 'object', power: 1.5, effect: 'confuse' },
    duck_o: { words: 'rubber duck|rubber ducks|rubber ducky', emoji: '🦆', arch: 'object', power: 1.5, effect: 'confuse' },
    poop: { words: 'poo|poopy|doo doo|dookie|dog poop|cow pie|cow patty|poop emoji', emoji: '💩', arch: 'object', element: 'poison', power: 2, effect: 'poison' },
    band: { words: 'marching band|rock band|mariachi|mariachi band|orchestra|brass band|boy band|choir group', emoji: '🎺', arch: 'humanoid', element: 'sound', power: 4, effect: 'confuse' },
    skull: { words: 'skulls|bones|bone', emoji: '💀', arch: 'object', element: 'shadow', power: 3 },
  };

  // ---------------- MORE SUBJECTS (compact table) ----------------
  // One group per "@" line: `@<emoji> <arch> <power> [el:<element>] [fx:<status>]` sets defaults, then entries
  // `name: synonym, synonym [overrides]` separated by " ; ". Overrides: `[<emoji> p<power> el:<el> fx:<fx> arch:<arch>]`.
  // Parsed below into the same { words, emoji, arch, element?, power?, effect? } shape as the table above.
  const SUBJECT_DATA = `
@🐕 walker 3.5
labrador: labrador retriever, black lab, yellow lab ; german shepherd: shepherd dog, alsatian ; beagle: beagles
dachshund: sausage dog, doxie ; corgi: welsh corgi, pembroke corgi ; rottweiler: rottie [p4.5]
doberman: doberman pinscher, dobie [p4.5] ; great dane: dane, giant dog [p4.5] ; dalmatian: firehouse dog, spotty dog
collie: border collie, rough collie ; boxer dog: boxer pup ; pit bull: pitbull, pittie, staffy [p4.5]
terrier: jack russell, airedale, bull terrier, boston terrier ; yorkie: yorkshire terrier [p2] ; schnauzer: miniature schnauzer
little dog: lap dog, toy dog, maltese, papillon [p2] ; pomeranian: pom, fluffy dog [p2] ; saint bernard: st bernard [p4.5]
bernese mountain dog: bernese, berner ; greyhound: racing dog, whippet ; basset hound: basset ; bloodhound: tracking dog, sniffer dog
spaniel: springer spaniel, king charles spaniel, cavalier ; frenchie: french bulldog ; akita: akita inu ; shiba inu: shiba
newfoundland: newfie [p4.5] ; mastiff: bullmastiff, cane corso [p5] ; chow chow: chow, lion dog ; shar pei: wrinkly dog
pekingese: peke [p2] ; bichon: bichon frise [p2] ; scottie: scottish terrier, westie ; setter: irish setter, english setter
irish wolfhound: wolfhound [p4.5] ; sighthound: borzoi, afghan hound, saluki ; australian shepherd: aussie, heeler, cattle dog
sheepdog: old english sheepdog, sheltie, shetland sheepdog ; labradoodle: doodle, goldendoodle
hunting dog: weimaraner, vizsla, rhodesian ridgeback, basenji
poodle: toy poodle, standard poodle [🐩] ; guide dog: seeing eye dog [🦮] ; service dog: therapy dog [🐕‍🦺]
police dog: k9, canine unit [p4.5] ; mutt: mongrel, pooch, stray dog ; dingo: wild dog, african wild dog ; coyote: prairie wolf [p4]
jackal [p4] ; hyena: hyaena, laughing hyena [p4.5 el:sound]
husky: siberian husky, sled dog, samoyed [el:ice] ; malamute: alaskan malamute [el:ice p4.5]
sled dog team: dogsled, dog sled [arch:swarm p5 el:snow]
@🐈 walker 3
cat: housecat, house cat, moggy, meow ; kitten: kitteh, baby cat [🐱 p2] ; kitty: kitty cat, kittycat [🐱 p2] ; tabby: tabby cat, ginger cat
siamese: siamese cat ; persian: persian cat, fluffy cat ; maine coon: coon cat ; sphynx: hairless cat, sphinx cat
fancy cat: ragdoll, bengal cat, scottish fold, russian blue, british shorthair ; black cat [🐈‍⬛ el:shadow fx:confuse]
alley cat: stray cat, tomcat, tom cat ; calico: calico cat, tortoiseshell cat ; fat cat: chonky cat, chonk [p3.5]
lynx: bobcat [p4] ; wildcat: wild cat, caracal, serval, ocelot [p4] ; savannah cat: munchkin cat
@🐅 walker 5.5
tiger: tiger cub [🐯] ; tigress: mama tiger ; white tiger: bengal tiger, royal tiger ; siberian tiger: amur tiger [el:ice] ; liger: tigon
sabertooth: saber tooth, sabertooth tiger, smilodon, saber toothed cat [p6]
panther: puma concolor, black leopard [🐆 el:shadow] ; leopard: leopard cub [🐆] ; snow leopard: snow cat [🐆 el:ice]
cheetah: fastest cat [🐆 p5] ; jaguar: jaguar cub, onca [🐆] ; mountain lion: catamount, painter cat [🐆 p5]
lioness: she lion [🦁] ; cave lion: ice age lion [🦁 p6]
@🦊 walker 3
fox: foxy, vixen, red fox ; arctic fox: snow fox, white fox [el:ice] ; fennec fox: fennec, desert fox [p2 el:sand] ; red panda: lesser panda, fire fox [p2.5]
@🐻 walker 5
polar bear: ice bear, white bear, nanuk [🐻‍❄️ p6 el:ice] ; panda: giant panda, panda bear [🐼 p4.5] ; black bear: american black bear
sun bear: honey bear [p4] ; cave bear: ice age bear [p6] ; koala: koala bear [🐨 p2.5]
teddy bear: teddy, stuffed bear, plush bear, stuffed animal [🧸 arch:object p2] ; raccoon: racoon, trash panda, bandit raccoon [🦝 p2.5]
@🐎 walker 4.5
horse: steed, stallion, mare, horsey ; pony: shetland pony, pony ride [🐴 p3] ; foal: filly, baby horse [🐴 p2.5]
clydesdale: shire horse, draft horse, workhorse [p5.5] ; racehorse: race horse, thoroughbred, derby horse ; warhorse: war horse, battle horse [p5.5]
donkey: burro, jenny donkey [🐴 p3.5] ; mule: hinny [🐴 p4] ; zebra: striped horse [🦓]
rocking horse: hobby horse [arch:object p2] ; carousel horse: merry go round horse [arch:object p2.5] ; wild horse: brumby, wild pony
@🐖 walker 3
pig: hog, piggy, swine, oink ; piglet: piggie, baby pig [🐷 p2] ; boar: wild boar, razorback [🐗 p4.5] ; warthog: wart hog [🐗 p4]
@🐑 walker 2.5
sheep: ewe, flock of sheep, baa ; lamb: lambkin, baby sheep [p2] ; goat: billy goat, nanny goat, goatling [🐐 p3] ; mountain goat: ibex, bighorn [🐐 p3.5]
llama: spitting llama [🦙 p3] ; alpaca: vicuna [🦙 p3]
@🐂 walker 5
bull: angry bull, raging bull, bullock [p5.5 fx:push] ; ox: oxen, oxcart ox ; calf: heifer, baby cow [🐄 p2.5] ; yak: himalayan yak [🐃]
longhorn: texas longhorn [fx:push] ; bison: american bison, wisent [🦬 p5.5 fx:push] ; buffalo: water buffalo, cape buffalo [🐃 p5.5 fx:push]
musk ox: muskox [🐃 el:ice] ; gaur: indian bison [🐃 p5.5]
@🐫 walker 4
camel: bactrian camel, two hump camel ; dromedary: one hump camel, arabian camel [🐪]
@🦌 walker 4
deer: doe, fawn, stag, buck deer ; reindeer: flying reindeer, santa reindeer [el:snow] ; moose: bull moose [p5] ; elk: wapiti [p4.5]
caribou: barren ground caribou [el:snow] ; irish elk: megaloceros, giant deer [p5.5] ; antelope: pronghorn, springbok
gazelle: thomson gazelle ; impala: impala herd ; wildebeest: gnu [p4.5] ; okapi: forest giraffe ; giraffe: giraffe calf [🦒 p5]
@🐓 walker 2.5
rooster: chanticleer, crowing rooster [el:sound] ; hen: mother hen, laying hen, biddy [🐔] ; chick: baby chick, chickie, peep [🐤 p1.5]
@🦆 walker 2.5
duck: ducky, mallard, quack, wood duck ; duckling: baby duck, ugly duckling [🐥 p1.5] ; goose: honker, canada goose [p3]
geese: gaggle of geese, flock of geese, gaggle [arch:swarm p3.5] ; turkey: gobbler, tom turkey, gobble gobble [🦃 p3]
swan: mute swan, trumpeter swan [🦢 p3.5 arch:swimmer] ; black swan [🦢 el:shadow arch:swimmer]
@🐦 flyer 2
crow: carrion crow, crow flock ; raven: common raven, black raven [el:shadow p2.5] ; pigeon: rock dove, city pigeon
seagull: gull, sea gull, herring gull ; dove: white dove, turtledove, peace dove [🕊️ el:light]
hummingbird: hummer bird [p1.5] ; songbird: robin, sparrow, finch, wren, bluebird ; cardinal: redbird, northern cardinal
canary: canary bird, yellow bird [🐤] ; woodpecker: sapsucker, flicker [p2.5] ; toucan: toco toucan, hornbill [p2.5]
seabird: pelican, albatross, cormorant, tern [p3] ; wading bird: stork, heron, egret, ibis [p3] ; whooping crane: crane bird, sandhill crane [p3]
kiwi bird: kiwi [arch:walker] ; puffin: atlantic puffin [el:ice] ; kingfisher: kookaburra [el:sound] ; magpie: jackdaw ; starling: murmuration [arch:swarm]
blue jay: jaybird ; roadrunner: road runner [arch:walker p2.5] ; cuckoo: cuckoo bird, coo coo bird [fx:confuse]
nightingale: mockingbird, singing bird [el:sound] ; blackbird: grackle ; game bird: quail, pheasant, partridge, grouse [arch:walker]
chickadee: chickadee bird ; oriole: baltimore oriole ; loon: common loon [el:water] ; lovebird: love bird [el:love]
bird of paradise: birds of paradise [el:rainbow] ; parakeet: budgie, budgerigar ; secretary bird: snake eating bird [arch:walker p3]
flock: flock of birds, bird swarm [arch:swarm p3.5] ; snow bunting: snowbird [el:snow]
parrot: polly, talking parrot, pirate parrot [🦜 el:sound fx:confuse] ; macaw: scarlet macaw, blue macaw [🦜] ; flamingo: pink flamingo, lawn flamingo [🦩 arch:walker]
peacock: peafowl, peahen [🦚 arch:walker fx:confuse] ; owl: hoot owl, barn owl, owlet, hooty [🦉 p2.5]
snowy owl: arctic owl, white owl [🦉 p2.5 el:snow] ; great horned owl: horned owl, eagle owl [🦉 p3]
@🦅 flyer 4.5
hawk: red tailed hawk, goshawk ; falcon: peregrine, peregrine falcon, gyrfalcon ; vulture: buzzard, carrion bird [el:poison] ; condor: andean condor [p5]
osprey: fish hawk, sea hawk ; kestrel: sparrowhawk [p3.5] ; terror bird: phorusrhacid, phorusrhacos [arch:walker p6] ; moa: giant moa [arch:walker p5]
@🐦 walker 4
ostrich: ostrich bird [p4] ; emu: emu bird ; cassowary: dinosaur bird [p5] ; dodo: dodo bird, extinct bird [🦤 p1.5]
@🐒 walker 3
monkey: cheeky monkey, monke, monkey business ; chimp: chimpy [🐵] ; chimpanzee: common chimpanzee [🐵] ; orangutan: orang utan, orangutang [🦧 p4.5]
baboon: mandrill [p3.5] ; gibbon: siamang ; lemur: ring tailed lemur, aye aye ; macaque: snow monkey, rhesus monkey
small monkey: capuchin, marmoset, tamarin, squirrel monkey [p2] ; howler monkey: howler [el:sound fx:confuse] ; spider monkey: long arm monkey
bonobo: pygmy chimp [p3.5] ; monkey horde: monkey army, troop of monkeys [arch:swarm p4 fx:confuse]
@🐁 swarm 1.5
mouse: mousey, field mouse, house mouse ; mice: field mice, three blind mice ; lab mouse: white mouse, lab mice ; dormouse: dormice
shrew: pygmy shrew, vole ; lemming: lemming horde [el:ice]
@🐹 walker 1.5
hamster: hammy, hamster ball ; gerbil: jird ; guinea pig: cavy ; chinchilla: chinchy ; capybara: capy, chill rodent [p3]
prairie dog: prairie pup [🐿️] ; meerkat: suricate [🐿️]
@🐿️ walker 2
squirrel: squirrely, grey squirrel, red squirrel ; chipmunk: chippy ; flying squirrel: glider squirrel [arch:flyer] ; groundhog: woodchuck, whistle pig, marmot
@🐇 walker 2
rabbit: wabbit, cottontail ; bunny: bunny rabbit, bunbun, hoppy [🐰] ; hare: jackrabbit, march hare ; arctic hare: snowshoe hare, snow rabbit [el:snow] ; easter bunny: easter rabbit [🐰 el:candy]
@🦡 walker 3
badger: european badger ; honey badger: ratel [p4.5] ; wolverine: glutton, skunk bear [p4.5] ; ferret: fuzzy noodle ; weasel: stoat, mink
ermine: snow weasel [el:snow] ; mongoose: meerkat cousin [p3.5]
@🦦 swimmer 2.5 el:water
otter: river otter, otter pup ; sea otter: ocean otter
@🦔 walker 2
hedgehog: hedgie, hedge pig ; porcupine: porky, quill pig [p3] ; echidna: spiny anteater [p2.5]
@🦨 walker 2.5 el:poison fx:blind
skunk: polecat, stinker
@🐀 walker 2
opossum: possum ; armadillo: dillo, armored rodent [p2.5] ; mole: star nosed mole, mole digger ; mole rat: hairless mole rat
anteater: giant anteater, aardvark, pangolin [p3]
@🦥 walker 2 fx:slow
sloth: lazy sloth, three toed sloth ; giant sloth: ground sloth, megatherium [p6]
@🦫 swimmer 3
beaver: busy beaver, dam builder ; platypus: duck billed platypus, duckbill [el:poison fx:poison] ; tapir: malayan tapir [🐗 arch:walker]
@🦘 walker 3.5
kangaroo: roo, boxing kangaroo, red kangaroo [fx:push] ; wallaby: wallaroo [p2.5] ; wombat: hairy nosed wombat [🐨 p2.5] ; quokka: happy quokka [p1.5]
sugar glider: glider possum [🐿️ arch:flyer p1.5] ; tasmanian devil: tassie devil [p3.5] ; bandicoot: bilby [🐀 p2] ; joey: baby kangaroo, baby roo [p1.5]
@🐘 giant 6.5 fx:push
elephant: pachyderm, jumbo, african elephant, asian elephant ; baby elephant: elephant calf [p4] ; war elephant: battle elephant [p7]
@🦛 giant 6
hippo: river horse ; hippopotamus: hippopotami ; pygmy hippo: baby hippo [p4]
@🦏 giant 6 fx:push
rhino: white rhino, black rhino ; rhinoceros: rhinoceri ; woolly rhino: wooly rhino [el:ice] ; paraceratherium: indricotherium [p8]
@🦣 giant 7 el:ice
mammoth: woolly mammoth, wooly mammoth ; mastodon: american mastodon [p6.5] ; glyptodon: giant armadillo [🐢 p5.5 el:earth]
@🦭 swimmer 3.5 el:water
seal: harp seal, baby seal, seal pup ; sea lion: california sea lion ; elephant seal: bull seal [p5] ; walrus: tusked seal [p5 el:ice] ; leopard seal: spotted seal [p4.5 el:ice]
@🐬 swimmer 4 el:water
dolphin: bottlenose dolphin, spinner dolphin ; porpoise: harbor porpoise ; narwhal: unicorn of the sea [🐋 el:ice p5] ; beluga: beluga whale, white whale [🐳 el:ice p5]
humpback: humpback whale, singing whale [🐋 arch:giant p7 el:sound] ; manatee: sea cow, dugong [🦭 p4] ; ichthyosaur: fish lizard [p5.5]
@🦞 walker 3 el:water
lobster: maine lobster, rock lobster ; crayfish: crawfish, crawdad, mudbug [p2] ; hermit crab: hermie [🦀 p2] ; king crab: alaskan king crab [🦀 p4]
coconut crab: robber crab [🦀 p3.5] ; horseshoe crab: living fossil crab [🦀] ; spider crab: japanese spider crab [🦀] ; shrimp: prawn, shrimpy [🦐 arch:swarm p1.5]
krill: krill swarm [🦐 arch:swarm p1.5] ; mantis shrimp: pistol shrimp, smasher shrimp [🦐 p4 fx:stun]
@🐚 object 1.5 el:water
clam: clamshell, quahog ; oyster: pearl oyster [🦪] ; mussel: scallop ; conch: conch shell ; seashell: sea shell
nautilus: chambered nautilus, ammonite [arch:swimmer p2.5] ; giant clam: killer clam [p4]
@🎐 swimmer 2.5 el:water fx:stun
jellyfish: jelly fish, sea jelly ; box jellyfish: sea wasp [el:poison fx:poison p3.5] ; man o war: portuguese man o war [el:poison fx:poison p3.5]
@⭐ swimmer 1.5 el:water
starfish: sea star ; sea urchin: urchin [🦔 fx:poison] ; sea cucumber: sea pickle [🥒] ; sea anemone: anemone [🌺 fx:poison]
sea slug: nudibranch, sea bunny [🐌] ; sand dollar: sea biscuit [🥮]
@🦑 swimmer 4 el:water
cuttlefish: cuttle [p3 fx:blind] ; vampire squid: deep sea squid [el:shadow fx:drain]
@🐟 swimmer 2.5 el:water
fish: fishy, fishie, fishy fish ; goldfish: gold fish, pet fish ; koi: koi fish, koi carp, carp ; catfish: cat fish, mudcat [p3] ; salmon: sockeye, king salmon
trout: rainbow trout [el:rainbow] ; tuna: bluefin tuna, tuna fish [p3] ; white fish: cod, halibut, flounder, haddock ; mackerel: herring
sardine: pilchard [arch:swarm p1.5] ; anchovy: anchovies [arch:swarm p1.5] ; minnow: tiddler [p1.5]
guppy: pet guppy [🐠 p1.5] ; betta: betta fish, fighting fish, siamese fighting fish [🐠] ; swordfish: sword fish [p4.5] ; marlin: blue marlin, sailfish [p4.5]
barracuda: cuda [p4] ; piranha: piranha swarm [arch:swarm p4 fx:drain] ; sturgeon: beluga sturgeon [p3.5] ; northern pike: muskie, muskellunge [p3]
tilapia: perch fish ; mahi mahi: dorado, dolphinfish
clownfish: clown fish, anemonefish [🐠] ; angelfish: angel fish [🐠] ; parrotfish: parrot fish [🐠] ; tang: blue tang, surgeonfish [🐠] ; neon tetra: tetra [🐠 p1.5 el:light]
pufferfish: blowfish, puffer fish, fugu [🐡 el:poison fx:poison] ; lionfish: lion fish, zebrafish [🐠 el:poison fx:poison] ; stonefish: stone fish [el:poison fx:poison]
anglerfish: angler fish, lanternfish, deep sea fish [el:light fx:blind p3.5] ; flying fish: flyingfish [arch:flyer] ; coelacanth: living fossil fish [p3.5]
manta ray: manta, devil ray [p4] ; stingray: sting ray [el:poison fx:poison p3.5] ; seahorse: sea horse, sea pony [🐠 p1.5]
leafy seadragon: sea dragon fish, seadragon [🐠 p2] ; school of fish: fish swarm, shoal of fish [arch:swarm p3.5] ; sunfish: mola mola, mola [p4]
dunkleosteus: armored fish, placoderm [p6] ; trilobite: trilobite fossil [🪲 p2 arch:walker]
@🐍 serpent 3 el:water
eel: freshwater eel, slippery eel ; moray eel: moray [p3.5] ; electric eel: electric fish, shock eel [el:lightning fx:stun p4] ; lamprey: sea lamprey [fx:drain]
hagfish: slime eel [el:slime fx:slow]
@🐢 swimmer 3 el:water
sea turtle: leatherback, green turtle, loggerhead ; snapping turtle: snapper [arch:walker p3.5] ; turtle: turtle shell, box turtle, terrapin [arch:walker]
tortoise: giant tortoise, galapagos tortoise [arch:walker fx:slow]
@🦕 giant 7 el:water
plesiosaur: plesiosaurus, elasmosaurus, nessie ; liopleurodon: pliosaur, kronosaurus [🐊 p7.5] ; mosasaur: mosasaurus, tylosaurus [🐊 p7.5]
@🦎 walker 2.5
lizard: lizardy, lizard tail ; gecko: leopard gecko, house gecko [p1.5] ; iguana: green iguana, marine iguana [p3] ; chameleon: color changer, kameleon [fx:confuse]
komodo: komodo dragon, monitor lizard [p5 el:poison fx:poison] ; bearded dragon: beardie [p2] ; gila monster: gila, beaded lizard [p3.5 el:poison fx:poison]
horned lizard: thorny devil, horned frog lizard [p2] ; skink: blue tongue skink [p1.5] ; frilled lizard: frill necked lizard [p2.5]
megalania: giant monitor [p6] ; axolotl: mexican walking fish, axie [p1.5 arch:swimmer el:water] ; salamander: fire lizard, fire newt [p2 el:fire fx:burn] ; newt: eft [p1.5]
@🐊 walker 5.5
crocodile: croc, nile crocodile ; alligator: gator [p5] ; caiman: cayman [p4] ; gharial: gavial [p4.5] ; saltwater crocodile: saltie, saltwater croc [p6]
sarcosuchus: supercroc, super croc [arch:giant p7] ; deinosuchus: terror croc [arch:giant p7]
@🐍 serpent 4 el:poison fx:poison
rattlesnake: rattler, diamondback ; mamba: black mamba, green mamba [p4.5] ; pit viper: copperhead, cottonmouth, water moccasin ; adder: puff adder
sidewinder: horned rattlesnake ; asp: egyptian asp ; coral snake: red yellow snake ; sea snake: sea krait [el:water] ; spitting snake: spitter snake [fx:blind]
boa: boa constrictor, constrictor [el:force fx:slow] ; garter snake: garden snake, grass snake [p2 el:nature fx:slow] ; titanoboa: giant boa, titano boa [arch:giant p7.5 el:force fx:slow]
@🐸 walker 2
toad: horned toad, warty toad, toadie [el:poison] ; bullfrog: bull frog [p2.5] ; tree frog: red eyed tree frog, peeper ; poison dart frog: dart frog, poison frog [el:poison fx:poison p3]
tadpole: polliwog, pollywog [arch:swimmer p1 el:water] ; cane toad: giant toad [el:poison fx:poison]
@🐛 swarm 1.5 el:nature
insect: bug, creepy crawly, critter ; caterpillar: catterpillar, fuzzy caterpillar ; inchworm: measuring worm ; silkworm: silk moth larva
maggot: larva, larvae ; grub: grubworm, beetle larva ; aphid: greenfly, weevil
@🐜 swarm 2 el:nature
ant: anthill, ant colony, worker ant ; fire ant: red ant [el:fire fx:burn p2.5] ; army ant: soldier ant, ant army [p3] ; termite: white ant [el:earth] ; bullet ant: giant ant [el:poison fx:poison p2.5]
@🐝 flyer 2.5 el:poison fx:poison
wasp: paper wasp ; hornet: hornet swarm [p3] ; giant hornet: asian giant hornet [p3.5] ; yellowjacket: yellow jacket
@🐞 swarm 1.5 el:nature
ladybug: ladybird, lady bug ; stink bug: stinkbug [el:poison fx:blind] ; firefly: lightning bug, fire fly [el:light fx:blind] ; glowworm: glow worm [el:light]
@🪲 swarm 2 el:nature
beetle: bug beetle ; dung beetle: dung roller ; stag beetle: pincer beetle [p2.5] ; rhinoceros beetle: rhino beetle, hercules beetle [p2.5 fx:push]
scarab: scarab beetle [el:sand] ; bombardier beetle: exploding beetle [el:explosive] ; june bug: june beetle
@🪳 swarm 1.5 el:nature
cockroach: roach, cucaracha ; bedbug: bed bug ; earwig: pincher bug ; silverfish: silver fish ; flea: flea circus [fx:drain] ; louse: lice, head lice [fx:confuse] ; dust mite: mite
@🦗 swarm 2 el:nature
cricket: chirping cricket [el:sound] ; grasshopper: hopper ; locust: locust swarm, plague of locusts [p4] ; cicada: periodical cicada [el:sound fx:confuse] ; katydid: bush cricket
praying mantis: mantis, preying mantis [arch:walker p2.5] ; stick insect: walking stick, leaf insect [arch:walker]
dragonfly: dragon fly, damselfly [arch:flyer] ; meganeura: giant dragonfly [arch:flyer p4.5]
@🦋 flyer 1.5 el:nature
moth: night moth, miller moth ; luna moth: moon moth [el:dream] ; atlas moth: giant moth [p2] ; monarch butterfly: monarch
@🦟 swarm 1.5 el:nature fx:drain
mosquito: skeeter, mozzie ; gnat: midge, no see um
@🪰 swarm 1.5 el:nature
housefly: house fly, bluebottle ; horsefly: horse fly, deer fly [fx:drain] ; fruit fly: fruitfly
@🐌 walker 1 el:slime fx:slow
snail: garden snail, escargot ; banana slug: garden slug, slimy slug ; giant snail: giant african snail [p2.5]
@🪱 serpent 1.5 el:nature
earthworm: worm, earth worm, wormy ; leech: bloodsucker [fx:drain] ; tapeworm: tape worm [fx:drain] ; giant worm: sandworm, death worm [arch:giant p6.5 el:sand]
@🐛 serpent 2.5 el:poison fx:poison
centipede: hundred legs ; millipede: thousand legs [el:nature] ; arthropleura: giant millipede [arch:giant p6 el:nature]
@🕷️ walker 3 el:poison fx:poison
tarantula: hairy spider [p3.5] ; black widow: widow spider ; brown recluse: recluse spider ; wolf spider: hunting spider ; jumping spider: jumper spider [p2 fx:stun]
daddy longlegs: daddy long legs, harvestman [p1.5 el:nature fx:slow] ; trapdoor spider: trap door spider [fx:pull] ; camel spider: sun spider [p3.5]
@🦂 walker 3.5 el:poison fx:poison
scorpion: stinger scorpion ; emperor scorpion: giant scorpion [p4.5] ; sea scorpion: eurypterid [el:water p5]
@🐻 walker 1 el:nature
tardigrade: water bear, moss piglet
@🦕 giant 7 el:earth
brachiosaurus: brachio [p7.5] ; brontosaurus: bronto ; diplodocus: diplo ; apatosaurus: thunder lizard ; argentinosaurus: titanosaur [p8] ; sauropod: long neck, longneck
stegosaurus: stego, spiky tail dino [p6 arch:walker] ; ankylosaurus: ankylo, club tail [p6 arch:walker fx:stun]
duckbill dinosaur: parasaurolophus, iguanodon, edmontosaurus, maiasaura [p5.5 arch:walker el:sound]
pachycephalosaurus: pachy, dome head, headbutt dino [p5 arch:walker fx:stun] ; protoceratops: proto [p4 arch:walker] ; styracosaurus: styraco [p6 arch:walker fx:push]
therizinosaurus: scythe lizard [p6 arch:walker] ; dimetrodon: sail back [p4.5 arch:walker el:fire]
@🦖 walker 5.5
allosaurus: allo [p6.5] ; carnotaurus: carno [p6] ; giganotosaurus: giga [arch:giant p7.5] ; baryonyx: fish eating dino [p6 el:water] ; ceratosaurus: albertosaurus [p6]
dilophosaurus: dilo, spitter dino [p4.5 el:poison fx:blind] ; deinonychus: utahraptor [p4.5] ; troodon: smart dino [p3.5]
compsognathus: compy [arch:swarm p2] ; microraptor: four wing dino [arch:flyer p2.5] ; oviraptor: egg thief [p3] ; gallimimus: ornithomimus, ostrich dino [p4]
archaeopteryx: first bird [🐦 arch:flyer p2.5]
@🦅 flyer 5.5
pterodactyl: pterosaur, terror dactyl ; pteranodon: ptero [p5] ; quetzalcoatlus: quetzal [arch:giant p7]
@🦅 flyer 5
griffin: gryphon, griffon ; hippogriff: hippogryph ; roc: giant roc [p6.5] ; thunderbird: thunder bird [el:lightning fx:stun p6] ; harpy [p4 fx:confuse]
@🐍 serpent 6
hydra: many headed serpent [p6.5 el:poison fx:poison] ; sea serpent: sea dragon [el:water] ; naga [el:water p5] ; gorgon: medusa [fx:stun el:earth] ; lindworm [el:poison] ; amphisbaena [p4.5]
@🐂 giant 6.5
minotaur: bull man ; behemoth [p7.5 el:earth]
@🐎 walker 5
centaur: horse man [arch:humanoid] ; kelpie: water horse [el:water fx:pull] ; nightmare horse: nightmare steed [el:shadow fx:confuse] ; headless horseman: headless rider [arch:humanoid el:shadow] ; qilin: kirin [el:light p5.5] ; sleipnir: eight legged horse [p6]
@🧜 swimmer 4 el:water
mermaid: mer girl ; merman: mermen, merfolk ; siren [fx:confuse el:sound] ; selkie: seal folk
@🦍 giant 6.5
yeti: abominable snowman [el:ice fx:freeze] ; bigfoot: sasquatch, skunk ape [el:nature]
@🦁 giant 6
chimera: chimaera [el:fire fx:burn] ; sphinx: riddle cat [el:sand fx:confuse] ; manticore [el:poison fx:poison] ; nemean lion [p6.5]
@🐕 walker 6 el:fire fx:burn
cerberus: three headed dog, kerberos [p7] ; hellhound: hell hound, fire hound ; black dog: barghest [el:shadow fx:confuse]
@🧛 humanoid 5.5 el:blood_moon fx:drain
vampire: vamp, dracula, nosferatu ; vampire lord: vampire king [p7] ; vampire bride [p5]
@🧟 humanoid 4.5
mummy: pharaoh mummy [el:sand fx:slow] ; ghoul [el:shadow fx:drain] ; frankenstein: frankensteins creature, stitched man [el:lightning fx:stun p6]
@💀 humanoid 4 el:shadow
skeleton: skelly, spooky scary skeleton ; skeleton king: bone king [p6.5] ; lich: undead king [p7 el:void fx:drain] ; grim reaper: reaper [p7.5 fx:drain] ; necromancer: necro [p6 fx:weaken arch:humanoid]
@🦌 giant 6.5 el:ice fx:freeze
wendigo: windigo ; jackalope: horned rabbit [arch:walker p2.5 el:nature fx:confuse] ; antlered beast
@🟢 swarm 3 el:slime fx:slow
slime blob: blob, gloop, goo blob, slimeball ; king slime: giant slime [arch:giant p6] ; ooze: jelly cube [arch:giant p5]
@👺 humanoid 3.5
goblin: gob ; hobgoblin [p4.5] ; tengu: crow goblin [el:wind] ; gremlin [p3 el:digital fx:confuse] ; kobold [p2.5]
@👹 giant 6
orc: orc brute [arch:humanoid p5] ; troll: cave troll, bridge troll ; ogre: swamp ogre [p6.5 el:slime] ; oni: japanese ogre [el:fire] ; ettin: two headed giant [p7] ; bugbear [arch:humanoid p4.5] ; frost giant: ice giant, jotunn [el:ice fx:freeze p7.5] ; fire giant: lava giant [el:lava fx:burn p7.5] ; hill giant [p7 el:earth]
@🧝 humanoid 4 el:nature
elf: elves, wood elf ; dark elf: drow, shadow elf [el:shadow] ; high elf: moon elf [el:light] ; halfling: little folk [p2.5] ; fairy: faerie [🧚 p2 el:dream fx:confuse arch:flyer] ; pixie [🧚 p2 el:flower arch:flyer] ; sprite [🧚 p2 el:light arch:flyer] ; dryad: tree nymph [el:flower] ; faun [p3] ; will o wisp: wisp, ghost light [🔥 el:ghost arch:flyer p2 fx:confuse]
@🧔 humanoid 4 el:earth
dwarf: dwarves, dwarf miner ; gnome: garden gnome [🧙 p2] ; leprechaun [🍀 p2.5 el:rainbow fx:confuse]
@👁️ giant 6
cyclops: cyclopes, one eyed giant [p7 el:earth fx:stun] ; floating eye: eye beast, eyeball monster [arch:flyer el:psychic fx:stun p5]
@🗿 giant 6 el:earth fx:stun
gargoyle [arch:flyer p5] ; stone guardian: statue guardian ; living statue: moving statue [p5]
@😈 humanoid 4.5 el:fire fx:burn
imp [p2.5 arch:flyer fx:confuse] ; devil: the devil [p6.5] ; archfiend: arch devil [p7.5] ; krampus [p5 el:shadow] ; efreet: ifrit, fire genie [p6]
@🧙‍♀️ humanoid 5 el:poison
witch: old witch, sea witch, hag ; coven: witch coven, three witches [arch:swarm] ; witch doctor: shaman [🧙 el:nature] ; druid [🧙 el:nature] ; enchantress: enchanter [🧙 el:psychic fx:confuse] ; fortune teller: seer, oracle [🔮 el:psychic p3]
@🧞 humanoid 5.5 el:cosmic
genie: djinn, jinn, genie of the lamp ; magic carpet: flying carpet, carpet ride [arch:vehicle el:wind p3.5]
@🦊 walker 4.5 el:fire
kitsune: fox spirit, nine tailed fox [fx:confuse] ; huli jing
@🐢 swimmer 4 el:water
kappa: river imp ; dragon turtle: turtle dragon [p6.5 arch:giant]
@🐊 swimmer 5 el:water
bunyip ; lizardman: lizard man, lizard folk [🦎 arch:humanoid el:poison] ; fishman: fish man, fish folk [🐟 arch:humanoid] ; swamp creature: swamp thing, bog creature [el:slime arch:humanoid] ; loch ness: lake monster [🦕 p6.5 arch:serpent] ; chupacabra [🐺 arch:walker el:blood_moon fx:drain p4]
@🌳 giant 6.5 el:nature fx:slow
ent: treant, tree folk, tree giant, walking tree ; mandrake: mandrake root [🌱 arch:walker p2.5 el:sound fx:stun] ; vine creature: vine beast [el:flower]
@🎁 walker 4.5
mimic: mimic chest, chest monster [fx:drain]
@🐦 flyer 4.5
cockatrice [fx:stun el:poison] ; thunder hawk [el:lightning] ; mothman: moth man [🦋 el:shadow fx:blind] ; vulture demon [el:shadow]
@👤 humanoid 4.5 el:shadow fx:confuse
boogeyman: bogeyman, boogie man ; shadow person: shadow man, shadow people ; doppelganger: evil twin, shapeshifter ; wraith [👻 el:ghost fx:drain p5] ; poltergeist [👻 el:ghost fx:push p4]
@🔥 humanoid 5.5
fire elemental: flame elemental [el:fire fx:burn] ; ice elemental: frost elemental [❄️ el:ice fx:freeze] ; water elemental [🌊 el:water fx:push] ; earth elemental: rock elemental [🪨 el:earth fx:stun] ; air elemental: wind elemental [🌪️ el:wind fx:push] ; lightning elemental: storm elemental [⚡ el:lightning fx:stun]
@🦝 walker 3
tanuki: raccoon dog [fx:confuse] ; baku: dream eater [🐘 el:dream fx:drain p4.5] ; yokai [👺 el:ghost fx:confuse p4]
@👨‍🚒 humanoid 4
firefighter: fireman, firewoman, fire fighter [el:water]
@👮 humanoid 4
police officer: cop, policeman, police, officer ; sheriff: deputy [🤠] ; detective: private eye, sleuth [🕵️ p3.5] ; spy: secret agent, double agent [🕵️] ; security guard: bouncer [💂 p4.5] ; royal guard: palace guard, beefeater [💂]
@👩‍⚕️ humanoid 3
doctor: doc, physician, surgeon ; nurse ; dentist: tooth doctor [fx:stun] ; veterinarian: vet, animal doctor ; paramedic: emt, ambulance driver
@👨‍🍳 humanoid 3.5
chef: cook, head chef, master chef [el:fire] ; baker: pastry chef [el:candy] ; lunch lady: cafeteria lady [el:slime fx:poison] ; butcher [p4.5] ; pizza guy: delivery guy, delivery driver [🛵 arch:vehicle p3]
@👩‍🏫 humanoid 3
teacher: substitute teacher ; principal: headmaster, head teacher, vice principal [p4.5 fx:stun] ; librarian [fx:slow] ; coach: gym teacher, pe teacher [🏋️ p4] ; tutor: homework helper [p2.5]
@🧹 humanoid 3
janitor: custodian, caretaker [el:water] ; maid: housekeeper, cleaner [p2.5] ; robot butler: butler, robo butler [🤖 p3.5 el:metal]
@👩‍🚀 humanoid 4 el:cosmic
astronaut: spaceman, cosmonaut ; space marine: space trooper [p5.5]
@👨‍🔬 humanoid 3.5 el:acid
scientist: lab scientist, chemist ; mad scientist: evil scientist, crazy scientist [p5 el:chaos fx:confuse] ; inventor: tinkerer, engineer [el:metal] ; professor: prof [el:psychic] ; doctor frankenstein: mad doctor [p4.5 el:lightning]
@👨‍🌾 humanoid 3.5 el:nature
farmer: farmhand, old farmer ; gardener [p2.5 el:flower] ; beekeeper: bee keeper [p3] ; shepherd [p3]
@🤠 humanoid 4
cowboy: cowgirl, cowpoke, wrangler ; outlaw: bandit, train robber [p4.5] ; ranger: park ranger [el:nature] ; rodeo clown [p2.5 fx:confuse]
@🪓 humanoid 4.5
lumberjack: woodcutter, logger [🧔]
@👷 humanoid 4 el:metal
construction worker: builder, construction guy, hard hat ; plumber [el:water] ; electrician [el:lightning fx:stun] ; mechanic: car mechanic [p3.5] ; miner: coal miner [⛏️ el:earth] ; handyman: repairman [p3.5] ; welder [el:fire fx:burn]
@📮 humanoid 3
mail carrier: mailman, postman, mail lady, postal worker [📬] ; paperboy: paper boy, newspaper boy [🗞️ el:paper p2.5]
@🧑‍✈️ humanoid 3.5
pilot: airline pilot ; fighter pilot: ace pilot, jet pilot [p4.5 arch:vehicle 🛩️] ; flight attendant: stewardess, air hostess [p2.5]
@⚓ humanoid 3.5 el:water
sailor: seaman, deckhand ; sea captain: ship captain, skipper [👨‍✈️ p4] ; fisherman: fishermen, angler [🎣 p3] ; diver: scuba diver, deep sea diver [🤿 arch:swimmer]
@🏊 humanoid 3.5 el:water
lifeguard: life guard ; surfer: surfer dude [🏄 fx:push] ; olympic swimmer: pro swimmer [p3]
@🧑‍⚖️ humanoid 3
referee: ref, umpire, ump [fx:stun] ; judge: the judge [p4 fx:weaken] ; lawyer: attorney [fx:confuse]
@👶 humanoid 1.5
baby: infant, newborn, bebe ; toddler [p2 el:chaos] ; little brother: baby brother, lil bro, younger brother [👦 p2 fx:confuse] ; little sister: baby sister, lil sis [👧 p2 fx:confuse] ; big brother: older brother, big bro [👦 p3.5] ; big sister: older sister, big sis [👧 p3.5] ; cousin [🧒 p2.5] ; twin: identical twins [👯 p3 arch:swarm] ; new year baby [🍼 el:time p2]
@👵 humanoid 3
grandma: granny, nana, grandmother, gran, mee maw [el:love] ; grandpa: grandad, gramps, grandfather [👴] ; old man: old geezer, elderly man [👴 fx:slow p2.5] ; old lady: little old lady [p2.5 fx:slow] ; aunt: auntie, aunty [👩] ; uncle [👨]
@👩 humanoid 3.5
mom: mommy, mother, mama, ma, mum ; dad: daddy, father, papa, pops [👨] ; stepmom: step mom, evil stepmother [p4 el:poison] ; babysitter: nanny, sitter [p3]
@🤓 humanoid 2.5 el:psychic
nerd: geek, smart kid, know it all ; bully: school bully [😠 p4 fx:weaken el:force] ; class clown [🤪 el:chaos fx:confuse] ; teachers pet [p2] ; new kid [p2]
@🧑‍💻 humanoid 3 el:digital
gamer: gamer kid ; pro gamer: esports player, pro player [p5] ; noob: newbie, n00b, nub, beginner [p1.5 fx:confuse] ; speedrunner: speed runner [p4.5 el:time] ; hacker [p4.5 fx:confuse] ; tryhard: sweat, sweaty player [p4.5] ; programmer: coder, developer [p3] ; streamer: live streamer, game streamer ; content creator: youtuber, vlogger, video creator ; influencer: social media star [🤳 el:love fx:confuse] ; karen: angry customer, speak to the manager [😠 el:sound fx:stun p4]
@🏹 humanoid 4
archer: bowman, marksman [fx:push] ; ranger hunter: hunter, huntress [el:nature] ; sharpshooter: marksperson [p5]
@🛡️ humanoid 5 el:light
paladin: holy knight, crusader ; cleric: priest, healer [p3.5] ; monk: shaolin monk [🥋 el:force fx:stun] ; templar [p5.5]
@🪓 humanoid 5.5 el:force
barbarian [p6] ; berserker: berserk [el:blood_moon fx:weaken p6] ; viking: norseman, viking raider, shieldmaiden [p5.5] ; warlord: chieftain [p6]
@🥷 humanoid 4.5 el:shadow
rogue: thief, burglar, robber [🦹 fx:blind] ; shinobi ; ronin: masterless samurai [⚔️ el:force] ; samurai: shogun [⚔️ el:force p5.5] ; kunoichi: female ninja
@🤺 humanoid 4.5
fencer: swordsman, duelist ; musketeer: three musketeers [p4] ; swashbuckler [p4.5]
@🦸 humanoid 6 el:energy
superhero: super hero, hero ; superheroine: super woman, super girl [🦸‍♀️] ; sidekick [p3.5]
@🦹 humanoid 5.5 el:shadow
supervillain: super villain, villain, bad guy, evil genius ; henchman: henchmen, minion, goon, thug [p3 arch:swarm] ; evil overlord: dark lord, overlord [p7 el:void]
@🧔 humanoid 4 el:earth
caveman: cavemen, cave man, neanderthal, cavewoman [🪨 fx:stun] ; mountain man: hermit [p3.5]
@👑 humanoid 4.5 el:light
pharaoh: king tut [el:sand] ; king: the king [🤴] ; queen: the queen [👸] ; prince: crown prince [🤴 p3.5] ; princess [👸 p3.5 el:love] ; emperor: empress [p5.5] ; sultan: shah [p4.5] ; czar: tsar [p5 el:ice] ; duke: duchess [p3.5] ; royal family: royals [arch:swarm p5]
@🤼 humanoid 5 el:force fx:stun
sumo wrestler: sumo, sumotori [p6] ; wrestler: pro wrestler ; luchador: masked wrestler [🎭] ; boxer: prizefighter, heavyweight [🥊] ; karate master: black belt, sensei [🥋] ; kung fu master: kung fu fighter [🥋 p5.5] ; mma fighter: cage fighter [🥊] ; bodybuilder: muscle man, gym bro, strongman [🏋️ p5.5] ; weightlifter: powerlifter [🏋️]
@📣 humanoid 3 el:sound
cheerleader: cheer squad [fx:confuse] ; mascot: team mascot [🐻 p3.5]
@💃 humanoid 3
ballerina: ballet dancer, prima ballerina [el:wind fx:confuse] ; dancer: breakdancer, tap dancer [🕺] ; disco dancer [🕺 el:rainbow]
@🎤 humanoid 3.5 el:sound fx:stun
rapper: mc, emcee ; dj: deejay, disc jockey [🎧] ; rock star: rockstar, guitarist, rocker [🧑‍🎤 p4] ; pop star: popstar, diva [p3.5 el:love] ; opera singer: soprano [p4] ; singer: vocalist, karaoke singer [p3] ; drummer [🥁] ; boy band: boyband [arch:swarm el:love] ; orchestra: symphony [🎻 arch:swarm p4.5] ; one man band [🥁 el:chaos]
@🎩 humanoid 3.5 el:psychic
magician: illusionist, conjurer [fx:confuse] ; ventriloquist: ventriloquist dummy [🗣️ el:sound fx:confuse] ; hypnotist [🌀 fx:confuse p4] ; circus ringmaster: ringmaster [p4] ; juggler [🤹 p3] ; acrobat: trapeze artist, tightrope walker [🤸 p3] ; stuntman: stunt double, daredevil [🏍️ p4.5]
@🧑‍🎨 humanoid 2.5 el:paper
artist: painter [el:rainbow] ; sculptor [el:earth] ; photographer: paparazzi [📸 fx:blind] ; author: writer, novelist [✍️] ; news reporter: reporter, journalist, news anchor [🎙️ el:sound] ; weatherman: weather man, weather lady [⛅ el:wind] ; movie director: film director [🎬]
@👨‍💼 humanoid 3
businessman: business man, businesswoman, ceo, boss man [💼 el:force] ; billionaire: millionaire, tycoon [🤑 p4] ; banker: accountant [p2.5 el:paper] ; office worker: intern, employee [p2] ; president: the president, prime minister [p4.5] ; mayor: governor [p3.5] ; tax collector: taxman [p3 fx:drain] ; salesman: car salesman, used car salesman [p2.5 fx:confuse]
@🧑‍🌾 humanoid 3
hippie: hippy [☮️ el:flower fx:confuse] ; tourist: sightseer [📸 p2] ; explorer: adventurer, treasure hunter [🧭 p4] ; archaeologist: archeologist [🧭 el:sand] ; mountain climber: climber, rock climber [🧗 p3.5] ; hiker: backpacker [🥾 p2.5] ; camper: boy scout, girl scout [⛺ p2.5]
@👨‍🚀 humanoid 4
race driver: racing driver, race car driver [🏎️ arch:vehicle p5] ; truck driver: trucker [🚚 arch:vehicle p5] ; bus driver: school bus driver [🚌 arch:vehicle p4.5] ; taxi driver: cabbie, cab driver [🚕 arch:vehicle p4]
@⛹️ humanoid 4 el:force
athlete: olympian, jock ; football player: quarterback, linebacker [🏈 p5] ; soccer player: footballer, goalkeeper, goalie [⚽] ; baseball player: slugger, batter [⚾] ; tennis player [🎾] ; hockey player: hockey goon [🏒 p4.5] ; golfer [🏌️ p3] ; sprinter: runner, track star [🏃 el:wind] ; skateboarder: skater, sk8er [🛹 p3.5] ; snowboarder: skier [🏂 el:snow] ; gymnast [🤸 p3.5] ; jockey [🏇 p3.5]
@🧑‍🚒 humanoid 4.5
bodyguard: secret service [🕶️] ; bounty hunter [🔫 p5] ; mercenary: merc, hired sword [⚔️ p5] ; special forces: commando [🪖 arch:swarm p6]
@👼 humanoid 3 el:love
cupid: cherub, love archer [fx:confuse]
@🧑‍🍼 humanoid 2.5
tooth fairy [🧚 el:dream arch:flyer] ; fairy godmother [🧚 el:dream p4] ; sandman: sand man, mr sandman [😴 el:dream fx:slow p4] ; father time: old father time [⌛ el:time fx:slow p5] ; mother nature [🌍 el:nature p6.5] ; jack frost [❄️ el:ice fx:freeze p4.5]
@🎅 humanoid 4.5 el:snow
santa: santa claus, saint nick, father christmas, kris kringle ; mrs claus: mrs santa [🤶 p3.5] ; christmas elf: santa elf, elf helper, santas helper [🧝 p2] ; nutcracker: nutcracker soldier [💂 p3.5 el:metal] ; sugar plum fairy [🧚 el:candy p2.5 arch:flyer]
@⛄ humanoid 3.5 el:snow fx:freeze
snowman: snowmen, snow man, snow person ; snow angel [p2.5] ; abominable snow beast [arch:giant p6]
@🐰 walker 2.5 el:candy
egg bunny
@🍪 humanoid 2.5 el:candy
gingerbread man: gingerbread, gingerbread men, gingerbread boy
@🎃 humanoid 3.5 el:fire
jack o lantern: jackolantern, pumpkin head, pumpkin king [fx:blind] ; scarecrow: straw man [🌾 el:nature fx:confuse]
@🦃 walker 3
thanksgiving turkey: giant turkey, turkey monster [p4]
@☀️ planet 8 el:fire fx:burn
sun: the sun, our sun, sol ; sunspot: sun spot [p5] ; red giant: red giant star [🔴 p8] ; neutron star: magnetar [⚪ p8 el:gravity fx:pull] ; pulsar [🌟 el:energy fx:stun p7.5] ; quasar [🌟 el:cosmic p8] ; supernova: supernovae, hypernova [💥 el:explosive fx:push p8] ; white dwarf [⚪ el:light p7] ; black dwarf [⚫ el:shadow p7 fx:blind] ; brown dwarf [🟤 p6.5]
@🪐 planet 7 el:cosmic
mercury: planet mercury [🌑 el:fire p6] ; venus: planet venus [🟡 el:acid fx:burn] ; mars: planet mars, red planet [🔴 el:sand] ; jupiter: planet jupiter, gas giant [🟠 p8 el:gravity] ; saturn: planet saturn, ringed planet [p7.5] ; neptune: planet neptune [🔵 el:ice fx:freeze] ; pluto: dwarf planet, planet pluto [🌑 el:ice p5] ; planet earth: the earth, our planet [🌍 el:nature p8] ; exoplanet: alien planet [p6.5] ; ceres [🌑 p5] ; europa: icy moon [🌑 el:ice p5] ; io: volcanic moon [🌑 el:lava p5]
@☄️ planet 6.5 el:cosmic fx:burn
comet: halleys comet ; asteroid: space rock, meteor, meteorite [🪨 el:earth fx:stun] ; asteroid belt: asteroid field [🪨 arch:swarm p7] ; shooting star: falling star, wishing star [🌠 el:light p4] ; meteor shower: meteor swarm [🌠 arch:swarm p7]
@🌌 planet 8 el:cosmic
galaxy: spiral galaxy, andromeda ; nebula: nebulae, star nursery [el:rainbow fx:blind p7] ; star cluster: cluster of stars, constellation, big dipper [✨ el:light p7] ; space dust: stardust, cosmic dust [✨ arch:swarm p3]
@🛰️ vehicle 5 el:metal
space station: iss, orbital station ; satellite: spy satellite [p4 el:digital] ; space probe: probe, voyager probe [p3.5] ; space junk: space debris [arch:swarm p4] ; mars rover: rover, moon buggy [🚙 p4]
@🛸 vehicle 7 el:cosmic
alien mothership: mothership, mother ship, alien fleet ; planet destroyer: battle station, doom station [🌑 p8 el:void] ; space cruiser: starship, star cruiser [🚀 p6.5]
@🚀 vehicle 6 el:fire
rocket ship: rocketship, spaceship, space ship, spacecraft ; space shuttle: shuttle [p6.5] ; lunar lander: moon lander, landing module [🛸 p5 el:metal] ; escape pod: space pod [p3.5]
@👩‍🚀 object 3 el:cosmic
astronaut suit: space suit, spacesuit [🧑‍🚀] ; space helmet: astronaut helmet [⛑️ p2.5]
@🌵 object 3.5 el:nature fx:poison
cactus: cacti, saguaro, prickly pear ; thorn bush: thornbush, bramble, briar, thorns [🥀 fx:weaken] ; tumbleweed [🌾 arch:walker p2 el:wind fx:confuse] ; pinecone: pine cone [🌰 p2.5] ; acorn [🌰 p1.5]
@🌻 object 2.5 el:flower
sunflower [el:light fx:blind] ; rose: red rose, rosebush [🌹 fx:poison] ; tulip [🌷] ; cherry blossom: sakura [🌸 fx:confuse] ; hibiscus [🌺] ; daisy [🌼] ; dandelion [🌼 el:wind fx:blind] ; lily: water lily, lily pad [🌸 el:water] ; lotus: lotus flower [🌸 el:light] ; orchid [🌸] ; lavender [💜 fx:slow] ; marigold [🌼] ; poppy [🌺 el:dream fx:slow] ; daffodil [🌼] ; carnation [🌸] ; violet [💜] ; bluebell [💙] ; lilac [💜] ; peony [🌸] ; wildflower: flower patch [🌼] ; blossom: bloom [🌼] ; bouquet: flower bouquet, bunch of flowers [💐] ; corpse flower: rafflesia, stink flower [🌺 el:poison fx:poison p4]
@🌿 object 2 el:nature
four leaf clover: four leaf, lucky clover, shamrock [🍀 el:rainbow fx:confuse] ; poison ivy: poison oak, poison sumac [☘️ el:poison fx:poison p3] ; vine: jungle vine, creeper vine, liana [fx:slow p3] ; ivy: climbing ivy [fx:slow] ; moss: mossy rock [🌿 fx:slow p1.5] ; fern [🌿] ; leaf: leaves, autumn leaves [🍃 el:wind] ; seed: sunflower seed [🌱 p1] ; sprout: sapling, seedling [🌱 p1.5] ; seaweed: kelp, sea weed [🌿 el:water fx:slow] ; bamboo: bamboo stalk, bamboo shoot [🎋 p3.5] ; hay bale: haystack, hay [🌾 p3.5]
@🍄 object 2.5 el:nature
mushroom: shroom, toadstool, fungus [fx:poison] ; giant mushroom: huge mushroom, mushroom tree [arch:building p5.5] ; extra life mushroom: 1up mushroom, green mushroom [p2 el:energy] ; poison mushroom: death cap [el:poison fx:poison p3] ; glowing mushroom: glow shroom [el:light fx:blind]
@🌳 building 5.5 el:nature fx:stun
tree ; oak tree: oak, mighty oak ; palm tree: coconut tree [🌴] ; pine tree: pine, evergreen, fir tree [🌲] ; christmas tree: xmas tree [🎄 el:snow] ; willow tree: willow, weeping willow [fx:slow] ; redwood: sequoia, giant sequoia, redwood tree [🌲 p7] ; baobab: baobab tree [p6.5] ; maple tree: maple [🍁] ; birch tree: birch [p5] ; bonsai: bonsai tree [🪴 arch:object p2.5] ; potted plant: houseplant, plant pot [🪴 arch:object p2.5] ; dead tree: spooky tree, haunted tree [🥀 el:shadow] ; jungle: rainforest [🌴 p6.5 fx:slow]
@🪴 walker 4 el:nature fx:drain
venus flytrap: flytrap, fly trap, venus fly trap ; man eating plant: carnivorous plant, killer plant [p5] ; pitcher plant [p3 el:acid fx:poison] ; sundew [p2.5 el:slime fx:slow]
@🐚 object 3 el:water
coral: coral reef [🐚]
@☁️ flyer 3.5 el:steam fx:blind
cloud: fluffy cloud, cumulus ; thundercloud: storm cloud, thunderhead [⛈️ el:lightning fx:stun p5] ; rain cloud: raincloud [🌧️ el:water fx:slow] ; fog bank: fog, mist [🌫️ fx:blind] ; smog: smog cloud [🌫️ el:smoke fx:poison]
@🌈 object 4 el:rainbow fx:confuse
rainbow: double rainbow ; aurora: northern lights, aurora borealis [🌌 el:light fx:blind]
@❄️ object 2 el:snow fx:freeze
snowflake: snow flake ; icicle [🧊 el:ice p3] ; snowdrift: snow pile, snowbank [🌨️ p3.5 arch:building] ; hailstone [🧊 el:ice fx:stun p3]
@🧊 building 7 el:ice fx:freeze
iceberg: ice berg ; glacier: ice sheet [p7.5 fx:slow] ; ice cave: frozen cave [p5]
@🌋 building 7.5 el:lava fx:burn
volcano: volcanic eruption ; lava pool: lava lake [🔥 p6] ; geyser: old faithful [⛲ el:steam fx:lift p5]
@⛰️ building 7.5 el:earth fx:stun
mountain: mount everest, everest, mountain peak ; hill: hillside [p5] ; cliff: cliff face [p6] ; sand dune: dune [🏜️ el:sand fx:blind p5] ; mesa: butte [🏜️ el:sand p6] ; canyon: grand canyon [🏜️ p7]
@🏝️ building 6.5 el:water
island: desert island, tropical island, deserted island ; atoll [p5.5]
@💎 building 5 el:crystal
crystal cave: crystal cavern, gem cave ; geode [arch:object p3.5] ; stalactite: stalagmite [p4.5 fx:stun] ; gemstone: gem, quartz, amethyst [arch:object p3] ; cave: cavern [🕳️ el:shadow fx:blind p5]
@👾 humanoid 4.5 el:digital
glitch monster: glitch, glitched [fx:confuse] ; space invader: pixel alien [arch:swarm p3.5] ; virus: computer virus, malware [🦠 fx:poison arch:swarm p3.5] ; pixel creature: 8 bit monster, pixel monster [p3] ; lag monster: lag, lag spike [🐌 fx:slow p3]
@😡 giant 7
boss: boss fight, boss monster [p6.5] ; final boss: last boss, true final boss, endboss [p8 el:chaos] ; mini boss: miniboss, sub boss [p5] ; secret boss: superboss, hidden boss [p8 el:void] ; raid boss: world boss [p8]
@🧍 humanoid 2
npc: villager, background character, side character ; shopkeeper: merchant, item shop guy [🧑‍💼 p2.5] ; quest giver: old man with a quest [🧓 p2] ; guard npc: town guard [💂 p3] ; random encounter [p3]
@❤️ object 2.5 el:love
health pack: medkit, first aid kit, health kit [🩹 el:energy] ; heart container: extra heart, health heart [p2.5] ; extra life: 1up, oneup [💚 el:energy p2]
@🧪 object 3.5 el:acid
potion: magic potion, elixir ; health potion: healing potion, red potion [❤️ el:love] ; mana potion: blue potion [💙 el:energy] ; poison potion: poison vial, poison flask [☠️ el:poison fx:poison] ; love potion [💘 el:love fx:confuse] ; invisibility potion [👻 el:ghost fx:blind] ; shrink potion: shrinking potion [🔽 fx:shrink] ; growth potion: grow potion, giant potion [🔼 el:nature p4]
@🎁 object 3
loot box: lootbox, mystery box, gift box [el:chaos fx:confuse] ; treasure chest: loot chest [🧰 p4 el:metal] ; supply drop: care package, airdrop [📦 p4.5]
@⭐ object 4 el:light
power star: invincibility star, magic star [fx:blind el:rainbow] ; experience orb: xp, exp, experience points [✨ p2 el:energy] ; power up: powerup [✨ el:energy p3.5]
@🗝️ object 3 el:metal
dungeon key: skeleton key, boss key, golden key [🔑] ; magic wand: wand, magic stick, fairy wand [🪄 el:cosmic] ; crystal ball: scrying orb, fortune ball [🔮 el:psychic fx:confuse] ; spell book: spellbook, grimoire, tome, book of spells [📖 el:cosmic p4] ; magic scroll: scroll, ancient scroll [📜 el:paper] ; amulet: talisman, pendant, charm necklace [📿 el:light] ; magic ring: ring of power, enchanted ring [💍 el:void p4] ; enchanted sword: magic sword, legendary sword, sword in the stone [🗡️ el:light p5.5] ; pixel sword: 8 bit sword, diamond sword [🗡️ el:digital p4] ; magic staff: wizard staff, staff of power [🪄 el:energy p4.5] ; magic lamp: genie lamp, oil lamp [🪔 el:cosmic] ; cursed idol: cursed statue, golden idol [🗿 el:shadow fx:weaken p4] ; philosophers stone: philosopher stone [💎 el:crystal p5] ; power gauntlet: magic gauntlet [🧤 el:cosmic p7] ; magic mirror: enchanted mirror [🪞 el:psychic fx:confuse] ; hourglass: sand timer [⏳ el:time fx:slow]
@🎮 object 2.5 el:digital
game controller: controller, gamepad, joystick ; game console: video game console [🕹️ p3.5] ; arcade machine: arcade cabinet [🕹️ p5 arch:building] ; save point: checkpoint [💾 p2] ; respawn point: spawn point [🔁 p2]
@🍎 food 2.5
apple: red apple ; green apple [🍏] ; pear [🍐] ; pineapple [🍍 p3] ; coconut [🥥 p3 fx:stun]
watermelon [🍉 p3.5] ; cantaloupe [🍈] ; honeydew [🍈] ; jackfruit [🍈 p3.5]
lemon [🍋 el:acid fx:blind] ; lime [🍋 el:acid fx:blind] ; grapefruit [🍊 el:acid] ; tangerine: clementine, mandarin [🍊]
grape: grape bunch [🍇] ; raisin [🍇 p1.5] ; prune [🍇 p1.5] ; plum [🍒] ; cherry [🍒 p2] ; cranberry [🍒 p1.5] ; lychee [🍒]
strawberry [🍓] ; raspberry [🍓 p2] ; blueberry [🫐 p2] ; blackberry [🫐 p2]
mango [🥭] ; papaya [🥭] ; passion fruit [🥭] ; durian: stinky fruit [🥭 p3.5 fx:poison]
kiwi fruit: kiwifruit [🥝] ; dragon fruit: pitaya [🥭] ; starfruit: star fruit, carambola [🍋]
pomegranate [🍎] ; avocado: avo [🥑] ; olive [🫒 p1.5]
@🥦 food 2.5 el:nature
broccoli ; cauliflower ; brussels sprout: brussel sprout [🥬 fx:confuse] ; spinach [🥬 p3] ; kale [🥬] ; lettuce: iceberg lettuce [🥬]
cabbage [🥬 p3] ; celery: celery stick [🥬] ; asparagus [🥬] ; artichoke [🥬]
carrot [🥕] ; potato: spud, tater [🥔] ; sweet potato: yam [🍠] ; beet: beetroot [🍠] ; radish [🍠] ; turnip [🍠]
corn: corn on the cob, sweetcorn [🌽] ; pea: green pea, peas in a pod [🟢 p1.5] ; lima bean [🟢 p1.5]
cucumber [🥒] ; pickle: dill pickle, gherkin [🥒 el:acid] ; zucchini: courgette [🥒] ; butternut squash: squash [🎃 p3]
pumpkin [🎃 p4] ; tomato: cherry tomato [🍅 fx:blind] ; bell pepper: sweet pepper [🫑]
onion: red onion [🧅 fx:blind] ; garlic: garlic clove [🧄 fx:weaken]
chili pepper: chilli, hot pepper, jalapeno [🌶️ el:fire fx:burn] ; ghost pepper: carolina reaper [🌶️ p4.5 el:fire fx:burn]
@🥞 food 2.5
pancake: flapjack, hotcake, pancake stack ; waffle [🧇] ; french toast [🍞] ; toast: toasted bread [🍞]
cereal: breakfast cereal, corn flakes [🥣] ; oatmeal: porridge [🥣 fx:slow] ; egg: raw egg [🥚]
fried egg: sunny side up [🍳] ; scrambled egg [🍳] ; boiled egg: hard boiled egg [🥚] ; rotten egg: stink egg [🥚 el:poison fx:poison]
omelet: omelette [🍳] ; bacon: bacon strip, crispy bacon [🥓] ; hash brown: hashbrown [🥔]
bagel [🥯] ; croissant [🥐] ; muffin: blueberry muffin [🧁] ; cinnamon roll: cinnamon bun [🥐]
toaster pastry [🥧] ; syrup: maple syrup, pancake syrup [🍯 fx:slow] ; honey: honeypot [🍯 fx:slow]
butter: stick of butter [🧈 fx:confuse] ; peanut butter: pb [🥜 fx:slow] ; jelly: grape jelly [🍇 fx:slow] ; yogurt: yoghurt [🥛]
@🍔 food 3
burger ; hamburger ; cheeseburger [🍔] ; veggie burger: bean burger ; sloppy joe
hot dog: frankfurter, frank, chili dog [🌭] ; corn dog [🌭] ; sandwich: sammich, hoagie, club sandwich [🥪] ; grilled cheese: cheese toastie [🥪]
taco: taco shell [🌮] ; burrito: breakfast burrito [🌯] ; nacho: tortilla chip, loaded nacho [🧀] ; quesadilla [🌮] ; enchilada [🌯] ; tamale [🫔]
fries: french fries, french fry, curly fries [🍟] ; nuggets: chicken nugget [🍗] ; tater tot [🥔 p2] ; onion ring [🧅] ; mozzarella stick [🧀]
spaghetti: pasta, spaghetti dinner [🍝] ; lasagna: lasagne [🍝] ; mac and cheese: macaroni, mac n cheese [🧀 fx:slow]
cheese: cheddar, block of cheese [🧀] ; cheese wheel: wheel of cheese [🧀 p4.5] ; swiss cheese [🧀] ; string cheese [🧀 p2] ; fondue: cheese fondue [🫕 fx:slow]
sushi: sushi roll, maki [🍣] ; ramen: ramen bowl [🍜 el:steam] ; dumpling: potsticker, gyoza [🥟] ; egg roll [🥟]
fried rice [🍚] ; rice ball: onigiri [🍙] ; bento: bento box [🍱] ; curry: curry rice [🍛 el:fire] ; tempura [🍤]
soup: chicken noodle soup [🍲 el:steam] ; chili: chili con carne [🍲 el:fire] ; stew: beef stew [🍲] ; salad: garden salad [🥗 el:nature]
steak: t bone [🥩 p3.5] ; drumstick: turkey leg [🍗] ; ham: ham hock [🍖] ; spare rib: rack of ribs [🍖] ; meatloaf [🍖 p3.5] ; mystery meat [🍖 fx:poison]
kebab: shish kebab [🍢] ; falafel [🧆] ; gyro: doner [🥙] ; pita: pita bread [🥙] ; hummus [🥣 fx:slow]
mashed potato: mashed potatoes [🥔 fx:slow] ; gravy [🍲 fx:slow] ; bread: loaf of bread [🍞] ; baguette: french bread [🥖 p3.5 fx:stun]
fish stick: fish finger [🍤] ; turkey dinner: roast dinner [🍗 p4]
@🍿 food 2
popcorn: kettle corn ; potato chip: crisps, chip bag [🥔] ; cheese puff: cheese curl [🧀] ; pretzel: soft pretzel [🥨]
cracker: saltine [🍘] ; rice cracker: senbei [🍘] ; trail mix [🥜] ; peanut: goober [🥜 p1.5] ; walnut [🌰 p1.5]
granola bar: cereal bar [🥜] ; beef jerky: jerky [🥩] ; fruit snack: fruit gummy [🍬 el:candy] ; applesauce [🍎 fx:slow]
salsa [🍅 el:fire] ; guacamole: guac [🥑] ; ketchup: catsup [🍅 fx:blind] ; mustard [🌭 fx:blind] ; mayonnaise: mayo [🥚 fx:slow]
hot sauce: hot sauce bottle [🌶️ p3 el:fire fx:burn] ; barbecue sauce: bbq sauce [🍖] ; ranch dressing: ranch [🥗]
salt: salt shaker [🧂 fx:blind] ; black pepper: pepper shaker [🧂 fx:confuse] ; funnel cake [🍰] ; churro [🥨]
@🍬 food 2 el:candy
jelly bean ; gummy bear: gummi bear ; gummy worm: gummi worm, sour worm ; hard candy: boiled sweet ; sour candy [el:acid]
lollipop: lolly, sucker stick [🍭] ; candy cane ; chocolate bar: candy bar, chocolate [🍫] ; fudge [🍫] ; truffle: chocolate truffle [🍫]
marshmallow [🍡 fx:slow] ; smore: campfire smore [🍫] ; cotton candy: candy floss, fairy floss [🍭 fx:slow] ; taffy: saltwater taffy [fx:slow]
caramel [🍮 fx:slow] ; toffee ; licorice: liquorice ; jawbreaker [p3 fx:stun] ; gumball machine [p4.5]
bubble gum [el:bubble fx:slow] ; chewing gum: gum [fx:slow] ; rock candy [💎 p3] ; candy corn [🌽] ; peppermint: candy mint [el:ice]
butterscotch ; gumdrop: gum drop ; lemon drop [🍋] ; candy apple: caramel apple, toffee apple [🍎 p3] ; candy heart: conversation heart [💝]
popping candy: fizzing candy [el:explosive fx:stun] ; bonbon ; chocolate egg [🥚]
@🍰 food 2.5
cake: layer cake, chocolate cake [🎂 p3] ; birthday cake [🎂 p3.5] ; cupcake: fairy cake [🧁] ; cheesecake ; shortcake ; wedding cake [🎂 p5]
donut: frosted donut [🍩] ; doughnut: glazed doughnut [🍩] ; cookie: chocolate chip cookie, biscuit [🍪] ; fortune cookie [🥠] ; brownie [🍫] ; macaron [🍪]
pudding: pudding cup [🍮 fx:slow] ; custard [🍮 fx:slow] ; flan [🍮] ; gelatin: jiggly jelly, wobbly jelly [🟢 fx:confuse]
whipped cream: squirty cream [🍦 fx:blind] ; frosting: icing [🧁 fx:slow] ; sprinkles: rainbow sprinkles, hundreds and thousands [🌈 el:rainbow]
mochi [🍡] ; dango [🍡] ; mooncake [🥮] ; eclair [🍫]
@🍦 food 2.5 el:ice
ice cream: ice cream scoop ; ice cream cone: cone of ice cream ; ice cream sandwich ; sundae: hot fudge sundae [🍨]
popsicle: ice pop, ice lolly, freezer pop [🍧 fx:freeze] ; snow cone: snowcone [🍧 el:snow fx:freeze] ; shaved ice [🍧 fx:freeze]
frozen yogurt: froyo ; gelato [🍨] ; sherbet: sorbet [🍨]
@🥤 food 2.5
milk: glass of milk, carton of milk [🥛] ; chocolate milk: choccy milk [🥛] ; milkshake: malt [🥤] ; smoothie: fruit smoothie
juice box: juicebox [🧃] ; orange juice: oj [🧃] ; apple juice [🧃] ; fruit punch: punch bowl [🥤] ; lemonade [🍋 el:acid]
soda: cola, soda pop, fizzy drink [el:explosive fx:confuse] ; root beer [🥤] ; energy drink: energy can [p3.5 el:lightning]
sports drink [🥤] ; slushie: slushy, slush [🧋 el:ice fx:freeze] ; bubble tea: boba, boba tea [🧋 fx:slow]
coffee: cup of coffee, espresso [☕ el:steam] ; hot chocolate: hot cocoa, cocoa [☕ el:steam] ; tea: cup of tea, iced tea [🍵]
water bottle: bottle of water [💧 el:water]
@🍳 object 3
frying pan: skillet, fry pan [el:metal fx:stun] ; rolling pin [🪵 fx:stun] ; spatula: turner ; whisk: egg beater [🥄]
wooden spoon [🥄] ; ladle [🥄] ; spoon: teaspoon [🥄 p2] ; fork: dinner fork [🍴 p2] ; spork [🍴 p2] ; chopsticks [🥢 p2]
plate: dinner plate, dish [🍽️] ; mug: coffee mug [☕] ; teacup [🍵 p2] ; teapot [🫖 el:steam] ; kettle: tea kettle [🫖 el:steam fx:burn]
cooking pot: saucepan, stockpot [🍲 p3.5] ; cutting board: chopping board [🪵] ; cheese grater: grater [🧀]
toaster [🍞 el:fire] ; blender: smoothie maker [🥤 p3.5 fx:confuse] ; microwave: microwave oven [📺 p4 el:energy]
fridge [🧊 p5.5 el:ice fx:freeze] ; refrigerator [🧊 p5.5 el:ice fx:freeze] ; freezer: deep freezer [🧊 p5 el:ice fx:freeze]
oven: kitchen oven [🔥 p5 el:fire] ; stove: stovetop, cooker [🔥 p5 el:fire] ; dishwasher [🧼 p5 el:water]
coffee maker: coffee machine [☕ p3.5 el:steam] ; slow cooker [🍲 p3.5 fx:slow] ; pressure cooker [🍲 p4 el:steam]
lunchbox: lunch box, lunch pail, lunch bag [🍱 p2.5] ; thermos: flask [🧴 p2.5] ; cooler: ice chest [🧊 p3.5 el:ice]
@🛋️ object 4
couch [p5 fx:push] ; sofa: settee [p5 fx:push] ; couch cushion: sofa cushion [p2 fx:push] ; bean bag: beanbag chair [p2.5]
recliner: armchair [p4.5] ; rocking chair [🪑] ; table: dining table, kitchen table [🪑 p4.5] ; coffee table [🪑]
desk: school desk, office desk [🪑] ; bed: double bed [🛏️ p5] ; bunk bed: bunkbed [🛏️ p5.5] ; crib: cot [🛏️]
mattress: air mattress [🛏️ fx:push] ; pillow: bed pillow [🛏️ p1.5 fx:push] ; blanket: comforter, duvet, quilt [🛏️ p2 fx:blind]
sleeping bag [🛏️ p2] ; hammock [🛏️ p2] ; bookshelf: bookcase [📚 p5] ; dresser: chest of drawers [🗄️ p5]
filing cabinet: file cabinet [🗄️ p5 el:metal] ; wardrobe: closet [🚪 p5.5] ; door: front door [🚪 fx:stun] ; window: windowpane [🪟]
mirror: looking glass [🪞 el:light fx:blind] ; rug: carpet, doormat [🧶 p2 fx:confuse] ; curtain: drape [🪟 p2 fx:blind]
fireplace [🔥 p5 el:fire] ; chandelier [💡 p5] ; lamp: floor lamp, lampshade [💡 p3] ; lava lamp [💡 el:lava]
light bulb: lightbulb [💡 p2 el:light fx:blind] ; night light: nightlight [💡 p1.5 el:light]
clock: wall clock [🕰️ el:time] ; grandfather clock [🕰️ p5.5 el:time] ; cuckoo clock [🕰️ el:time fx:confuse]
alarm clock [⏰ p2.5 el:sound fx:stun] ; vase: flower vase [🏺 p2.5] ; picture frame: painting [🖼️ p2.5]
fish tank: aquarium [🐠 p5 el:water] ; safe: vault door, strongbox [🔐 p6 el:metal fx:stun] ; piggy bank [🐷 p2.5]
fan: electric fan [🌀 p3 el:wind fx:push] ; ceiling fan [🌀 p3.5 el:wind] ; air conditioner: ac unit [❄️ p4 el:ice fx:freeze]
space heater: heater [🔥 p3 el:fire] ; radiator [🔥 p4 el:fire] ; disco ball: mirror ball [🕺 p3 el:light fx:blind]
@🧹 object 2.5
broom: broomstick ; mop: mop bucket ; bucket: pail [🪣] ; sponge [🧽 p1.5 el:water] ; soap: bar of soap [🧼 el:bubble fx:confuse]
toilet paper: tp, bathroom tissue [🧻 p1.5 el:paper fx:confuse] ; tissue: facial tissue [🧻 p1] ; plunger [🪠 fx:pull]
toothbrush [🪥 p1.5] ; toothpaste [🪥 p1.5 fx:blind] ; shampoo: shampoo bottle [🧴 el:bubble fx:blind] ; bath towel: towel [🧻 p1.5]
bathtub: bath tub, tub [🛁 p5 el:water] ; sink: kitchen sink [🚰 p4.5 el:water] ; shower: shower head [🚿 p3 el:water]
hair dryer: hairdryer, blow dryer [💨 el:wind fx:push] ; rubber glove: washing up glove [🧤 p1.5]
vacuum cleaner: vacuum [p4 el:wind fx:pull] ; washing machine: washer [🧺 p5.5 el:water fx:confuse]
clothes dryer: tumble dryer, dryer [🧺 p5 el:wind fx:confuse] ; laundry basket: hamper [🧺 p2.5] ; dirty laundry: smelly laundry [👕 p2 el:poison fx:poison]
trash can: garbage can, trashcan, wastebasket, rubbish bin [🗑️ p3.5] ; garbage: trash, rubbish, junk [🗑️ p2.5 el:poison fx:poison]
dumpster: skip bin [🗑️ p6 el:poison fx:poison] ; trash bag: garbage bag, bin bag [🗑️ p2.5 el:poison] ; recycling bin [♻️ p3]
mousetrap: mouse trap [🪤 p2 fx:stun] ; fly swatter: flyswatter [🪰 p2 fx:stun] ; bug spray: insect spray [🦟 el:poison fx:poison]
air freshener [💨 el:flower fx:confuse]
@🔑 object 2
key: house key, key ring ; umbrella: brolly, parasol [☂️ p2.5 el:water fx:push] ; ladder: step ladder [🪜 p4]
rubber band: elastic band [➰ p1.5 fx:pull] ; paperclip: paper clip [📎 p1.5] ; stapler [📎 p2.5 fx:stun] ; tape: sticky tape, clear tape [🩹 p1.5 fx:slow]
duct tape [🩹 fx:slow] ; super glue: glue [🧴 fx:slow] ; candle: candlestick, wax candle [🕯️ el:fire fx:burn]
flashlight: torchlight [🔦 el:light fx:blind] ; battery: aa battery [🔋 el:lightning] ; extension cord: power cord, plug [🔌 el:lightning fx:stun]
suitcase: luggage [🧳 p3.5] ; briefcase: attache case [💼 p3] ; purse: coin purse [👛] ; handbag: tote bag [👜 p2.5] ; wallet [👛 p1.5]
envelope: letter envelope [✉️ p1.5 el:paper] ; package: parcel, cardboard box, delivery box [📦 p3] ; mailbox: letterbox, postbox [📫 p3.5]
newspaper: rolled up newspaper [📰 p2 el:paper fx:stun] ; magazine [📰 p2 el:paper] ; calendar [📅 p2 el:time] ; book: hardcover, paperback [📖 p2.5]
shopping bag: paper bag, plastic bag [🛍️ p1.5] ; garden hose: hose, hosepipe [🚿 p3 el:water fx:push] ; sprinkler: lawn sprinkler [💦 el:water]
watering can [🚿 el:water] ; flower pot [🪴 p2.5 el:earth]
wheelbarrow [🛒 p4] ; birdhouse [🏠 p2.5] ; traffic cone: road cone [🚧 p2] ; stop sign [🛑 p3 fx:stun] ; traffic light: stoplight [🚦 p4 el:light]
fire hydrant: hydrant [🚒 p4 el:water fx:push] ; manhole cover [⚫ p4.5 el:metal] ; park bench: bench [🪑 p4] ; vending machine [🥤 p5.5]
phone booth: telephone booth [☎️ p5] ; spare tire: tyre [⭕ p3.5 fx:push]
@📱 object 2.5 el:digital
phone: smartphone, cell phone, cellphone, mobile phone ; tablet: tablet computer ; laptop: laptop computer [💻 p3]
tv: tv set, flatscreen [📺 p4] ; television: telly [📺 p4] ; computer: desktop computer, pc [🖥️ p4] ; keyboard: computer keyboard [⌨️]
computer mouse [🖱️ p1.5] ; printer: printer jam [🖨️ p4 el:paper] ; remote control: remote, tv remote [🎛️ p1.5 fx:confuse]
camera: digital camera, camera flash [📷 el:light fx:blind] ; video camera: camcorder [📹] ; headphones: headset, earbuds [🎧 el:sound]
radio: car radio [📻 el:sound] ; boombox: ghetto blaster, stereo [📻 p3.5 el:sound fx:push] ; walkie talkie: two way radio [📻 el:sound]
telephone: landline, rotary phone [☎️ el:sound] ; pager: beeper [📟 p1.5] ; fax machine [📠 p4 el:paper]
floppy disk: floppy [💾 p1.5] ; cd: compact disc, dvd [💿 p1.5] ; vhs tape: videotape, cassette tape [📼 p2]
satellite dish [📡 p4 el:energy] ; record player: turntable, vinyl record [💿 el:sound] ; calculator: pocket calculator [🧮]
@✏️ object 2 el:paper
pencil: number 2 pencil, mechanical pencil [p2 el:metal] ; colored pencil: coloured pencil [🖍️] ; pen: ballpoint pen, ballpoint [🖊️] ; fountain pen [🖋️]
eraser: rubber eraser ; ruler: yardstick, meter stick [📏 p2.5 fx:stun] ; protractor [📐] ; drawing compass [🧭]
pencil sharpener: sharpener ; pencil case: pencil box [✏️ p2]
backpack: bookbag, schoolbag, knapsack, rucksack [🎒 p3] ; textbook: math book, school book [📚 p3.5 fx:stun]
homework: homework sheet, worksheet [📝] ; report card [📄 fx:weaken] ; test paper: pop quiz, quiz, exam [📝 fx:confuse]
notebook: exercise book, composition book [📓] ; binder: ring binder [📒 p2.5] ; folder: file folder [📁 p1.5] ; sticky note: post it [📝 p1]
index card: flash card, flashcard [📇 p1.5] ; dictionary: thesaurus [📕 p3.5] ; encyclopedia [📚 p4.5] ; comic book: comic [📚] ; yearbook [📘]
diploma: certificate [📜] ; map: world map, treasure map [🗺️] ; hall pass: detention slip [🎫 p1.5]
glue stick: glue bottle, school glue [🧴 el:slime fx:slow] ; scissors: safety scissors [✂️ p2.5] ; crayon: crayons box [🖍️ el:rainbow]
marker: felt tip, permanent marker [🖊️ el:rainbow] ; highlighter: highlighter pen [🖍️ el:light] ; chalk: sidewalk chalk [⬜ el:earth]
chalkboard: blackboard [⬛ p4.5 el:earth fx:stun] ; whiteboard: dry erase board [⬜ p4.5] ; locker: school locker [🗄️ p5 el:metal]
lunch tray: cafeteria tray [🍽️ p2.5 el:metal] ; globe: world globe [🌍 p3 el:earth] ; microscope [🔬 p3 el:metal] ; telescope [🔭 p3.5 el:cosmic]
test tube [🧪 el:acid] ; beaker: flask of chemicals [🧪 el:poison fx:poison] ; bunsen burner [🔥 el:fire fx:burn] ; abacus [🧮]
school bell [🔔 p3 el:sound fx:stun] ; thumbtack: pushpin, drawing pin [📌 p1.5] ; tape measure: measuring tape [📏 el:metal]
@🔧 object 3 el:metal
wrench: spanner, monkey wrench, pipe wrench [fx:stun] ; screwdriver: flathead [🪛] ; pliers [🔧] ; crowbar: pry bar [p3.5 fx:stun]
chainsaw: chain saw [🪚 p4.5] ; hand saw: handsaw, hacksaw [🪚] ; drill: power drill [🔩 p3.5] ; jackhammer: pneumatic drill [🔨 p5 el:earth fx:stun]
shovel: spade [⛏️ el:earth] ; rake: garden rake [🧹 el:nature fx:stun] ; pickaxe: pick axe [⛏️ p3.5 el:earth] ; pitchfork: hay fork [🔱 el:nature]
toolbox: tool kit, tool chest [🧰 p4] ; clamp: vise [🗜️ fx:slow] ; paint bucket: paint can, tin of paint [🪣 el:rainbow fx:blind]
paintbrush: paint brush, paint roller [🖌️ el:rainbow] ; spray paint: spray can [🎨 el:rainbow fx:blind] ; glitter: glitter bomb [✨ p1.5 el:rainbow fx:blind]
magnifying glass: magnifier [🔍 el:light fx:burn] ; blowtorch: blow torch [🔥 p3.5 el:fire fx:burn] ; fire extinguisher [🧯 p3.5 el:snow fx:blind]
leaf blower [💨 el:wind fx:push] ; snow blower: snowblower [❄️ p4 el:snow fx:push] ; fishing rod: fishing pole [🎣 el:water fx:pull]
grappling hook [🪝 fx:pull] ; wrecking ball: demolition ball [🏗️ p7 fx:stun]
@🔫 object 2 el:water
water gun: squirt gun, water pistol, water blaster ; foam dart blaster: dart blaster, foam blaster, toy blaster [el:force]
banana launcher [🍌 el:force fx:confuse] ; pie launcher: pie cannon [🥧 el:force fx:blind] ; peashooter: pea shooter [🟢 el:nature]
rubber chicken [🐔 el:force fx:confuse] ; whoopee cushion: whoopie cushion [💨 el:wind fx:confuse] ; pool noodle [🏊 el:force fx:push]
stink bomb [💨 el:poison fx:poison] ; silly string: party string [🎉 el:slime fx:slow] ; confetti [🎊 el:rainbow fx:blind]
party popper [🎉 el:explosive fx:stun] ; firecracker: cherry bomb [🧨 p3 el:explosive fx:stun] ; firework: roman candle [🎆 p3.5 el:explosive]
sparkler [🎇 el:fire fx:burn] ; glow stick: glowstick [✨ el:light] ; fog machine: smoke machine [🌫️ p3 el:smoke fx:blind]
bubble machine [🧼 el:bubble fx:confuse] ; snow machine [❄️ p3 el:snow fx:freeze] ; megaphone: bullhorn, loudhailer [📣 el:sound fx:push]
air horn: foghorn, vuvuzela [📯 el:sound fx:stun]
@🚌 vehicle 5
bus: city bus, transit bus ; school bus: yellow bus [p5.5] ; double decker bus: double decker [p5.5] ; minibus: shuttle bus [🚐 p4.5]
truck: lorry [🚚] ; pickup truck: pickup [🛻 p4.5] ; delivery truck: box truck, moving truck [🚚] ; mail truck: postal truck [🚚 p4.5]
eighteen wheeler: semi truck, big rig, semi [🚛 p6] ; dump truck: dumper truck, tipper truck [🚚 p5.5 el:earth] ; cement mixer: concrete mixer [🚛 p5.5 el:earth fx:slow]
garbage truck: trash truck, bin lorry [🚛 p5.5 el:poison fx:poison] ; tow truck: breakdown truck [🛻 fx:pull] ; monster truck [🛻 p6 fx:stun]
fire truck: fire engine, firetruck, ladder truck [🚒 p5.5 el:water fx:push] ; ambulance [🚑 el:sound] ; police car: cop car, squad car, patrol car [🚓 el:sound fx:stun]
ice cream truck: ice cream van [🚚 el:ice fx:freeze] ; food truck: taco truck [🚚] ; taxi: cab, taxicab, yellow cab [🚕 p4.5] ; suv: sport utility vehicle [🚙 p4.5]
van: minivan, camper van [🚐 p4.5] ; rv: motorhome [🚐 p5.5] ; tank: army tank, battle tank [🪖 p7 el:explosive]
tractor: farm tractor [🚜 p5] ; combine harvester: harvester [🚜 p6] ; bulldozer: dozer [🚜 p6 fx:push] ; excavator: digger [🏗️ p6 el:earth]
forklift: fork lift [🏗️ p4.5 fx:lift] ; construction crane: tower crane [🏗️ p6.5] ; steamroller: road roller [🚜 p6 fx:stun]
snowplow: snow plough [🚜 p5 el:snow fx:push] ; street sweeper: road sweeper [🧹 p4.5] ; ice resurfacer [🚜 p4.5 el:ice fx:freeze] ; lawn mower: lawnmower, riding mower [🚜 p3.5]
motorcycle: motorbike [🏍️ p4.5] ; dirt bike: motocross bike [🏍️ p4.5 el:earth] ; scooter: moped [🛵 p3.5] ; kick scooter: push scooter [🛴 p2.5]
bicycle: bike, pedal bike, push bike [🚲 p3] ; tricycle: trike [🚲 p2.5] ; unicycle [🚲 p2.5 fx:confuse] ; tandem bicycle: bicycle built for two [🚲 p3]
skateboard: skate board [🛹 p2.5] ; shopping cart: grocery cart, shopping trolley [🛒 p3] ; wagon: little red wagon [🛒 p3] ; stroller: pram, baby buggy [👶 p2.5]
go kart: gokart, go cart [🏎️ p3.5] ; bumper car: dodgem [🚗 p3.5 fx:stun] ; mine cart: minecart [🛒 p4 el:earth] ; rickshaw: tuk tuk [🛺 p3.5]
roller coaster: rollercoaster [🎢 p6.5 fx:confuse] ; teacup ride: spinning teacup [☕ p4 fx:confuse]
sled: sledge, toboggan [🛷 p3 el:snow] ; bobsled: bobsleigh [🛷 p4 el:ice] ; snowmobile: snow mobile, skidoo [🛷 p4.5 el:snow]
train: choo choo [🚆 p7] ; steam train: steam engine, locomotive [🚂 p7 el:steam] ; bullet train: high speed train [🚄 p7 el:wind] ; maglev: maglev train [🚄 p7 el:magnet]
freight train: cargo train [🚂 p7.5] ; subway train: metro, underground train [🚇 p6.5] ; tram: streetcar, trolley [🚊 p5.5] ; monorail [🚝 p6] ; cable car: gondola lift [🚡 p4.5]
helicopter: chopper, copter, heli [🚁 p5.5 el:wind] ; hot air balloon [🎈 p4 el:wind fx:lift] ; zeppelin: blimp, airship [🎈 p6 el:wind]
glider: hang glider [🛩️ p3.5 el:wind] ; biplane: crop duster [🛩️ p4.5]
@🚤 vehicle 4 el:water
boat ; speedboat: motorboat, powerboat ; jet ski: jetski, wave runner ; sailboat: sailing boat, sloop [⛵] ; canoe: dugout canoe [🛶 p3]
kayak [🛶 p3] ; rowboat: row boat, dinghy [🛶 p3] ; raft: life raft, rubber raft [🛶 p3] ; paddle boat: pedalo, swan boat [🛶 p3] ; gondola [🛶 p3.5]
hovercraft [p5] ; ferry: ferryboat [⛴️ p6] ; tugboat [🚢 p5.5] ; steamboat: paddle steamer [🚢 p6 el:steam] ; houseboat [🛥️ p5.5]
cruise ship: cruise liner, ocean liner [🛳️ p7.5] ; aircraft carrier [🚢 p8] ; battleship: warship [🚢 p7.5 el:explosive] ; submarine: u boat [🚢 p7] ; fishing boat: trawler [🚢 p5.5]
lifeboat [🛥️ p4.5] ; canal boat: narrowboat [🛥️ p5.5]
@🏰 building 7
castle: medieval castle, royal castle ; fort: fortress, stronghold [p6.5] ; palace: royal palace [p7.5] ; bouncy castle: bounce house, moonwalk [p4 el:force fx:push]
sand castle: sandcastle [🏖️ p4 el:sand] ; snow fort: snow castle [❄️ p4.5 el:snow fx:freeze] ; pillow fort: blanket fort [🛏️ p3 fx:push] ; gingerbread house [🍪 p4.5 el:candy]
school: schoolhouse, elementary school, middle school, high school [🏫] ; pyramid: egyptian pyramid [🔺 p8 el:sand] ; barn: red barn, hayloft [🏚️ p6]
skyscraper: high rise, highrise [🏙️ p8] ; office: office block [🏢 p7] ; apartment: apartment block, condo [🏢 p7] ; factory: mill [🏭 p7 el:smoke]
lighthouse [🗼 p6.5 el:light fx:blind] ; windmill [🌬️ p6 el:wind] ; wind turbine [🌬️ p6.5 el:wind fx:push] ; water tower [🗼 p6.5 el:water]
eiffel tower [🗼 p8 el:metal] ; leaning tower of pisa: leaning tower [🗼 p7.5] ; big ben: clock tower [🕰️ p7.5 el:time] ; statue of liberty [🗽 p8]
statue: monument, bronze statue [🗽 p6 el:metal] ; moai: easter island head, stone head [🗿 p7 el:earth] ; stonehenge [🗿 p7.5 el:earth] ; colosseum: coliseum [🏟️ p8]
stadium: football stadium [🏟️ p8] ; arena: sports arena [🏟️ p7.5] ; mall: shopping mall, shopping center [🏬 p7.5] ; supermarket: grocery store [🏪 p6.5]
convenience store: corner shop, gas station store [🏪 p6] ; gas station: petrol station, filling station [⛽ p6 el:explosive] ; bank: bank building [🏦 p7 el:metal]
museum: natural history museum [🏛️ p7.5] ; library: public library [🏛️ p7 el:paper] ; hotel: motel [🏨 p7.5] ; post office [🏤 p6.5 el:paper]
fire station: firehouse [🚒 p6.5 el:water] ; police station [🚓 p6.5] ; train station: railway station [🚉 p7] ; airport: terminal [🛫 p8]
movie theater: cinema, movie theatre [🎦 p6.5] ; theater: theatre, opera house [🎭 p7] ; circus tent: big top [🎪 p6 fx:confuse] ; arcade: game arcade [🕹️ p6]
bowling alley [🎳 p6.5] ; ice rink: skating rink [⛸️ p6 el:ice fx:freeze] ; water park [💦 p6.5 el:water] ; amusement park: theme park, fun fair [🎢 p7.5 fx:confuse]
ferris wheel: big wheel [🎡 p7 fx:confuse] ; carousel: merry go round [🎠 p6 fx:confuse] ; fountain: water fountain [⛲ p5.5 el:water]
restaurant: diner [🍽️ p6] ; bakery: bake shop [🥐 p6] ; candy shop: candy store, sweet shop [🍬 p6 el:candy] ; zoo [🏞️ p6.5 el:nature]
treehouse: tree house [🌳 p5 el:nature] ; tent: pup tent [⛺ p3.5] ; cabin: log cabin [🛖 p5.5] ; hut: shack [🛖 p4.5] ; cottage [🏡 p5.5]
mansion: manor [🏡 p7.5] ; farmhouse [🏡 p6.5] ; shed: garden shed [🛖 p4.5] ; garage [🏠 p5.5] ; greenhouse [🏡 p5 el:nature] ; silo: grain silo [🗼 p6.5]
haunted house: spooky house, haunted mansion [🏚️ p6.5 el:ghost fx:confuse] ; outhouse: porta potty, portapotty [🚽 p4.5 el:poison fx:poison] ; doghouse: kennel [🏠 p4]
bridge: suspension bridge, drawbridge [🌉 p7.5] ; power plant: power station [⚡ p7.5 el:lightning] ; nuclear power plant [☢️ p8 el:nuclear] ; oil rig [🛢️ p7.5 el:explosive]
@⚽ object 2.5 el:force
football: pigskin, american football [🏈] ; soccer ball [⚽] ; baseball: hardball [⚾] ; softball [🥎] ; tennis ball [🎾 p2] ; golf ball [⛳ p2 fx:stun]
beach ball [🏐 p1.5 fx:push] ; bowling ball [🎳 p5 fx:stun] ; bowling pin: tenpin [🎳 p2.5] ; rugby ball [🏉] ; cricket ball [🏏 p3 fx:stun]
ping pong ball: table tennis ball [🏓 p1] ; pool ball: billiard ball, eight ball, cue ball [🎱 p3] ; medicine ball [🏐 p4.5 fx:push] ; bouncy ball: super ball [🔴 p2 fx:confuse]
tennis racket: racquet, tennis racquet [🎾 p3] ; ping pong paddle: table tennis paddle [🏓] ; baseball bat [⚾ p3.5 fx:stun] ; cricket bat [🏏 p3.5 fx:stun]
golf club: putter [⛳ p3 fx:stun] ; pool cue: cue stick [🎱 p3] ; badminton birdie: badminton [🏸 p1.5] ; hockey skate: ice skate, figure skate [⛸️ p3 el:ice]
roller skate: rollerskate, inline skate [🛼 p2.5] ; ski: snow ski [🎿 p3 el:snow] ; snowboard [🏂 p3 el:snow] ; surfboard: boogie board [🏄 p3 el:water fx:push]
boxing glove: boxing mitt [🥊 p3.5 fx:stun] ; punching bag: heavy bag [🥊 p4 fx:push] ; dumbbell [🏋️ p4.5 el:metal fx:stun] ; kettlebell [🏋️ p4.5 el:metal fx:stun]
barbell [🏋️ p5.5 el:metal] ; yoga mat [🧘 p1.5] ; treadmill: running machine [🏃 p5 fx:slow] ; trampoline [🤸 p3.5 fx:lift]
trophy: trophy cup [🏆 p3.5] ; gold medal: medal [🥇 p2.5 el:light] ; silver medal [🥈 p2.5] ; bronze medal [🥉 p2.5]
dartboard: bullseye, archery target [🎯 p3] ; hula hoop: hoop [⭕ p2 fx:confuse] ; jump rope: skipping rope [🪢 p2 fx:slow] ; pogo stick [🦘 p2.5 fx:lift]
soccer goal: goal post, goalpost [🥅 p4.5] ; foosball table: foosball [⚽ p4.5] ; ping pong table: table tennis table [🏓 p5]
snorkel: diving mask [🤿 p1.5 el:water] ; scuba tank: oxygen tank, air tank [🤿 p3.5 el:water] ; swim fins: flipper [🤿 p1.5 el:water] ; life jacket: life vest [🦺 p2 el:water]
catchers mitt: baseball glove [🧤 p2] ; cleats: football boot [👟 p2] ; stopwatch: stop watch [⏱️ p2 el:time fx:slow] ; curling stone [🥌 p4 el:ice fx:push]
@🎵 object 3 el:sound
piano: upright piano [🎹 p6 fx:stun] ; grand piano: concert piano [🎹 p7 fx:stun] ; electric keyboard: synthesizer, synth [🎹] ; pipe organ: church organ [🎹 p6.5 fx:push]
electric guitar [🎸 p3.5 fx:stun] ; acoustic guitar [🎸] ; bass guitar [🎸 p3.5] ; ukulele: uke [🎸 p2] ; banjo [🪕]
drum set: drum kit [🥁 p4 fx:stun] ; snare drum [🥁] ; bass drum [🥁 p4 fx:push] ; bongo drum: bongo, conga [🪘] ; timpani: kettle drum [🥁 p4.5]
steel drum: steelpan [🥁 el:metal] ; tuba: sousaphone [🎺 p4 fx:push] ; trumpet: bugle [🎺] ; trombone [🎺] ; french horn [📯]
saxophone: sax [🎷] ; clarinet [🎷] ; oboe [🎷] ; violin: fiddle [🎻] ; viola [🎻] ; cello [🎻 p3.5] ; double bass: upright bass, contrabass [🎻 p4.5]
harp [🎼] ; flute [🎶] ; piccolo [🎶 p2] ; recorder [🎶 p2 fx:confuse] ; bagpipe: highland pipes [🎶 p3.5 fx:confuse] ; accordion [🪗] ; harmonica: mouth organ [🎵 p2]
xylophone [🎶] ; glockenspiel [🎶] ; marimba [🎶] ; triangle [🔺 p1.5] ; cymbal: crash cymbal [🥁 fx:stun] ; gong [🥁 p4 fx:stun]
kazoo [🎶 p1.5 fx:confuse] ; maraca [🎶 p2] ; tambourine [🥁 p2] ; cowbell [🔔 p2.5] ; jingle bell: sleigh bell [🔔 p1.5] ; handbell: bell [🔔 p2]
didgeridoo [🎶] ; microphone: mic [🎤 fx:stun] ; karaoke machine [🎤 p3.5 fx:confuse] ; music box [🎵 p2 fx:slow] ; tuning fork [🍴 p2 fx:stun] ; metronome [⏱️ p2 el:time]
@🎲 object 2
kite [🪁 el:wind] ; balloon animal: balloon dog [🎈 p1.5 el:wind] ; action figure: figurine [🦸] ; doll: baby doll, dolly [🪆] ; nesting doll: matryoshka, russian doll [🪆]
toy robot: wind up robot [🤖] ; toy car: die cast car [🚗 p1.5] ; remote control car: rc car [🚗] ; toy train: train set [🚂] ; toy soldier: tin soldier [💂]
toy boat: bath toy boat [⛵ p1.5 el:water] ; spinning top: whipping top [🌀 fx:confuse] ; marble: glass marble [🔮 p1.5 fx:confuse] ; dice [🎲]
card: playing card, deck of cards, trading card, ace of spades, joker card [🃏 p1.5] ; puzzle cube: speed cube [🎲] ; jigsaw puzzle: jigsaw, puzzle piece [🧩 fx:confuse]
building block: toy block, alphabet block, building brick [🧱 p2] ; jack in the box: jack in a box [🤡 fx:stun] ; fidget spinner: spinner [🌀 p1.5 fx:confuse]
pop it: fidget popper [🟣 p1.5] ; slime toy: putty, goo [🟢 el:slime fx:slow] ; play dough: playdough, modeling clay [🟡 el:slime fx:slow] ; pinata [🪅 p3 el:candy]
board game: chess set, checkers [🎲 p2.5] ; chess piece: chess pawn, pawn, rook [♟️] ; coil toy: coil spring toy [🌀 fx:confuse]
magic eight ball: magic 8 ball [🎱 el:psychic fx:confuse] ; paper airplane: paper plane [📄 p1 el:paper] ; origami: paper crane [📄 p1 el:paper]
kaleidoscope [🔭 el:rainbow fx:confuse] ; squeaky toy: dog toy [🦴 p1 el:sound fx:confuse]
paintball: paintball marker [🎨 p2 el:rainbow fx:blind]
sticker: sticker sheet [⭐ p1] ; toy drum [🥁 el:sound] ; bubble wand: bubble blower [🧼 p1.5 el:bubble fx:confuse]
@👕 object 2
shirt: t shirt, tshirt, tee shirt, tee ; hawaiian shirt: aloha shirt ; hoodie: hooded sweatshirt, sweatshirt [🧥] ; sweater: pullover, cardigan [🧥]
coat: overcoat, winter coat, parka [🧥] ; jacket: puffer jacket, bomber jacket [🧥] ; raincoat: rain jacket [🧥 el:water] ; lab coat [🥼]
pants: trousers, slacks [👖] ; jeans: blue jeans, denim [👖] ; shorts: short pants [🩳] ; overalls: dungarees [👖] ; sweatpants: tracksuit bottoms [👖]
underwear: undies, underpants [🩲 fx:confuse] ; tighty whities: tighty whitey [🩲 fx:confuse] ; boxer shorts [🩲 fx:confuse] ; diaper: nappy [🧷 el:poison fx:poison]
dress: gown, ball gown [👗] ; tutu: ballet tutu [🩰] ; swimsuit: bathing suit, swimming costume [🩱 el:water] ; onesie: footie pajamas [🩱] ; pajamas: pyjamas, pjs, jammies
bathrobe: dressing gown, robe [👘] ; kimono [👘] ; tuxedo: tux [🤵] ; necktie: neck tie [👔] ; bow tie: bowtie [🎀] ; cape: cloak, superhero cape [🦸 el:wind]
scarf: muffler [🧣] ; glove: winter glove [🧤] ; mitten: mitt [🧤] ; safety vest: hi vis vest [🦺] ; apron [🍳]
shoe: dress shoe, loafer [👞] ; sneaker: running shoe, tennis shoe, trainers [👟] ; boot: cowboy boot, work boot [👢 p2.5 fx:stun] ; hiking boot [🥾 p2.5]
rain boot: rubber boot, wellington, wellies [👢 el:water] ; high heel: stiletto [👠] ; sandal [👡] ; flip flop: flipflop, thong sandal [🩴 p1.5 fx:confuse]
slipper: bunny slipper, fluffy slipper [🥿 p1.5] ; ballet shoe: ballet slipper [🩰 p1.5] ; clown shoe: giant shoe [👞 p2.5 fx:confuse]
hat: sun hat, bonnet [👒] ; top hat: tophat, stovepipe hat [🎩] ; baseball cap: ball cap, cap [🧢] ; cowboy hat: ten gallon hat [🤠] ; party hat [🥳 p1.5]
beanie: woolly hat, toque [🧢] ; sombrero [👒] ; graduation cap: mortarboard [🎓] ; witch hat: wizard hat [🧙 el:psychic] ; chef hat: toque blanche [🎩]
crown: royal crown, kings crown [👑 p3 el:light] ; tiara: diadem [👑 p2.5 el:crystal] ; sunglasses: shades, sunnies [🕶️ fx:blind] ; glasses: eyeglasses, spectacles [👓]
goggles: swim goggles, safety goggles, ski goggles [🥽] ; mask: masquerade mask, party mask [🎭 fx:confuse] ; fake mustache: disguise, nose glasses [🥸 fx:confuse]
earmuffs [🎧 p1.5] ; lipstick [💄 p1.5 el:love] ; umbrella hat [☂️ p1.5 fx:confuse]
@💎 object 3 el:crystal
diamond: sparkly diamond [fx:blind] ; ruby [el:fire] ; emerald [el:nature] ; sapphire [el:water]
topaz ; opal [el:rainbow] ; crystal geode [p3.5]`;
  (function parseSubjects() {
    const owned = Object.create(null);
    for (const k in subjects) { owned[k.replace(/_/g, ' ')] = 1; for (const w of subjects[k].words.split('|')) owned[w] = 1; }
    let def = null;
    for (const raw of SUBJECT_DATA.split('\n')) {
      const line = raw.trim();
      if (!line || line[0] === '#') continue;
      if (line[0] === '@') {
        const m = line.slice(1).trim().split(/\s+/);
        def = { emoji: m[0], arch: m[1], power: +m[2] };
        for (const x of m.slice(3)) { if (x.indexOf('el:') === 0) def.element = x.slice(3); else if (x.indexOf('fx:') === 0) def.effect = x.slice(3); }
        continue;
      }
      for (let ent of line.split(' ; ')) {
        ent = ent.trim();
        if (!ent || !def) continue;
        const d = Object.assign({}, def);
        const mo = ent.match(/\[([^\]]*)\]\s*$/);
        if (mo) {
          ent = ent.slice(0, mo.index).trim();
          for (const x of mo[1].trim().split(/\s+/)) {
            if (/^p[\d.]+$/.test(x)) d.power = +x.slice(1);
            else if (x.indexOf('el:') === 0) d.element = x.slice(3);
            else if (x.indexOf('fx:') === 0) d.effect = x.slice(3);
            else if (x.indexOf('arch:') === 0) d.arch = x.slice(5);
            else if (x) d.emoji = x;
          }
        }
        const ci = ent.indexOf(':');
        const name = (ci < 0 ? ent : ent.slice(0, ci)).trim();
        const key = name.replace(/\s+/g, '_');
        if (!name || owned[name] || subjects[key]) continue;
        owned[name] = 1;
        const syn = ci < 0 ? [] : ent.slice(ci + 1).split(',').map((w) => w.trim()).filter((w) => w && !owned[w]);
        for (const w of syn) owned[w] = 1;
        d.words = syn.join('|');
        subjects[key] = d;
      }
    }
  })();


  // ---------------- MODIFIERS ----------------
  const sizes = {
    tiny: { words: 'tiny|small|little|mini|miniature|micro|teeny|itty bitty|baby|smol|pocket|puny|weak', mult: 0.5 },
    big: { words: 'big|large|huge|bigger|great|grand|fat|thicc|chonky|chunky|heavy duty', mult: 1.6 },
    giant: { words: 'giant|gigantic|enormous|massive|colossal|humongous|ginormous|mega|titanic|monster sized|jumbo|mammoth sized|immense|vast|towering|super size|supersized|xl|xxl', mult: 2.4 },
    planet: { words: 'planet sized|planet size|world sized|universe sized|galaxy sized|infinite size|biggest ever|biggest|largest|cosmic sized|city sized|mountain sized|building sized', mult: 3.5 },
  };
  const counts = {
    two: { words: 'double|twin|twins|pair|duo|both hands|dual|two', count: 2 },
    three: { words: 'triple|trio|three', count: 3 },
    few: { words: 'few|several|some|couple|multi|multiple|many|lots|lots of|bunch|bunch of|bunches|group', count: 5 },
    swarm: { words: 'swarm|hundreds|thousands|millions|countless|endless|infinite number|army|horde|legion|flock|herd|school of|storm of|rain of|barrage of|volley|tons of|mass|masses|everything', count: 12 },
  };
  const speeds = {
    fast: { words: 'fast|quick|quickly|rapid|speedy|swift|lightning fast|instant|instantly|turbo|zoom|zooming|hyper speed|supersonic|sonic speed|faster than light|warp speed|sudden|surprise|sneaky|sneak attack', mult: 1.8 },
    slow: { words: 'slow|slowly|lazy|sluggish|gentle|gently|floaty|drifting|snail', mult: 0.6 },
  };
  const origins = {
    sky: { words: 'from the sky|from above|from space|from heaven|from the clouds|out of the sky|overhead|down on|on top of|above them|from orbit|sky high' },
    ground: { words: 'from the ground|from below|underground|from under|beneath|out of the ground|from the floor|from the earth|under them|below them' },
    behind: { words: 'from behind|behind them|sneak attack from|backstab|back stab|from the back' },
    around: { words: 'around them|all around|surround|surrounding|from all sides|circle|encircle|everywhere' },
    hands: { words: 'from my hands|with my hands|both hands|my fist|from my fist|palms' },
    eyes: { words: 'from my eyes|eye|eyes|with my eyes|laser eyes stare|stare|glare|look at' },
    mouth: { words: 'from my mouth|mouth|with my mouth|open mouth' },
  };
  const effects = {
    burn: { words: 'burn|burning|ignite|scorch|on fire|set on fire|sets on fire|torch them|roast|cook|toast', effect: 'burn', form: 'orb', element: 'fire' },
    freeze: { words: 'freeze|freezing|frozen|frostbite|ice them|chill them|solid ice', effect: 'freeze', form: 'cage', element: 'ice' },
    stun: { words: 'stun|stunned|stunning|knock out|knockout|ko|dizzy|daze|dazed|paralyze|paralysis|paralyzed|petrify|stone them|turn to stone|shock them|bonk them|faint', effect: 'stun', form: 'bolt', element: 'lightning' },
    poison: { words: 'poison them|poisoned|infect|infected|sicken|disease them|rot them', effect: 'poison', form: 'orb', element: 'poison' },
    pull: { words: 'pull|pulls|suck|sucks|suck in|drag|drags|yank|attract them|reel in|vacuum', effect: 'pull', form: 'gravitywell', element: 'gravity' },
    push: { words: 'push|pushes|knockback|knock back|knock away|blow away|send flying|launch away|blast away|shove|fling away|bounce|off the pedestal|off the edge|off the tower|ring out', effect: 'push', form: 'shockwave', element: 'force' },
    lift: { words: 'lift|levitate|float|floating|up into the air|into the air|launch up|juggle|airborne|antigravity|zero gravity', effect: 'lift', form: 'gravitywell', element: 'gravity' },
    slow: { words: 'slow them|slowness|tired|sleepy them|sticky trap|stuck|glue them|tangle|tangled|entangle', effect: 'slow', form: 'curse', element: 'time' },
    blind: { words: 'blind|blinded|blinding|flash|flashbang|flash bang|smoke screen|cant see|darkness them|sand in eyes|glitter', effect: 'blind', form: 'shockwave', element: 'light' },
    shrink: { words: 'shrink|shrinks|shrunk|tiny them|make them small|mini them|ant size|ant sized', effect: 'shrink', form: 'curse', element: 'psychic' },
    confuse: { words: 'confuse|confused|confusing|trick|prank|troll|trolling|dizzy spin|funny|laugh|tickle them|scare|spook|fear|terrify|embarrass|rickroll|distract|dance|dancing|disco', effect: 'confuse', form: 'curse', element: 'psychic' },
    drain: { words: 'drain|steal health|life steal|lifesteal|siphon|leech|vampire bite|absorb their|suck their energy|soul steal|steal their', effect: 'drain', form: 'bite', element: 'blood_moon' },
    weaken: { words: 'weaken|weak them|break armor|armor break|shatter|crack them|corrode them|nerf|debuff|curse them', effect: 'weaken', form: 'curse', element: 'shadow' },
  };
  const intensity = {
    super: { words: 'super|very|really|extra|ultra|hyper|power|powered|strong|stronger|strongest|more|max|maximum|maxed|full power|full|epic|awesome|insane|crazy|extreme|deadly|ultimate|legendary|mythic|mythical|godly|divine power|turbo|omega|alpha|supreme|mighty|overpowered|op|giga|tera|massive power|devastating|lethal|brutal|savage|explosive power|beefy|raging|furious', add: 1, form: 'powerup' },
    god: { words: 'god|gods|god tier|godlike|infinite|infinity|unlimited|limitless|endless power|almighty|all powerful|omnipotent|instant kill|one shot|one hit|one hit ko|kill everything|destroy everything|destroy the universe|end the world|apocalypse|armageddon|universe ending|world ending|ragnarok|thanos snap|snap|infinity gauntlet|cheat|cheat code|hack win|win|i win|auto win|game over|unbeatable|unstoppable|1000000|nine thousand|over 9000|over nine thousand', add: 3, form: 'explosion' },
  };
  const verbs = {
    shoot: { words: 'shoot|shoots|fire|fires|blast|blasts|launch|cast|casts|unleash|beam at|zap|zaps|send out|release', delivery: 'projectile' },
    hit: { words: 'hit|hits|strike|strikes|attack|attacks|smack|whack|wallop|clobber|thump|bash|beat|destroy|obliterate|annihilate|wreck|demolish|crush|kill|defeat|hurt|damage|break|end them|finish|finish them|fatality', role: 'attack', fallbackForm: 'punch' },
    throwv: { words: 'throw at|toss at|hurl at|chuck at|drop on|drop|drops', delivery: 'throw' },
    rainv: { words: 'rain|rains|make it rain|shower them|pour', delivery: 'rain' },
    become: { words: 'become|turn into|transform into|morph into|change into|shift into|i am|im a|i am a|be a', form: 'transform' },
    open: { words: 'open|opens|create|creates|make|makes|form|forms|generate|conjure|manifest|craft|build|spawn', role: 'attack' },
    freezev: { words: 'freeze them|freezes', form: 'cage', element: 'ice' },
    defendv: { words: 'protect myself|protect me|save me|keep me safe|block it|block that|defend myself|brace|brace myself', form: 'shield', role: 'defend' },
    healv: { words: 'heal myself|heal me|drink a|eat a|patch up|drink|drinks|drinking|drank', form: 'heal', role: 'heal' },
    flyv: { words: 'fly|flies|soar|hover|glide', form: 'dodge', role: 'defend' },
    play: { words: 'play|plays|playing|played|play the|play a|play my|play some|jam on|perform|blast music|crank up the|turn up the music', form: 'shockwave', element: 'sound' },
    teleportv: { words: 'teleport behind|nothing personnel|nothing personal kid', form: 'teleport', role: 'defend' },
  };
  const targets = {
    them: { words: 'them|him|her|it|enemy|opponent|foe|target|the other guy|the other player|bad guy|villain|rival|everyone|you' },
  };
  const fillers = {
    filler: { words: 'the|and|with|into|onto|of|at|on|in|to|my|me|i|a|an|that|this|then|so|like|just|go|use|uses|using|do|does|did|lets|let|gonna|wanna|is|are|was|be|will|would|can|could|should|very much|please|ok|okay|yes|yeah|now|right now|hey|bro|dude|literally|actually|kinda|sort of|some kind of|kind of|type of|thing|stuff|their|his|its|your|our|out|up|down|over|for|from|by|as|all|it' },
  };
  const stopwords = { the: 1, and: 1, with: 1, into: 1, onto: 1, of: 1, at: 1, on: 1, in: 1, to: 1, my: 1, me: 1, that: 1, this: 1, then: 1, so: 1, like: 1, just: 1, use: 1, uses: 1, using: 1, does: 1, did: 1, lets: 1, let: 1, gonna: 1, wanna: 1, are: 1, was: 1, will: 1, would: 1, can: 1, could: 1, should: 1, please: 1, okay: 1, yes: 1, yeah: 1, now: 1, hey: 1, bro: 1, dude: 1, literally: 1, actually: 1, kinda: 1, thing: 1, stuff: 1, their: 1, his: 1, its: 1, your: 1, our: 1, out: 1, for: 1, from: 1, all: 1, them: 1, him: 1, her: 1 };

  // ---------------- MORE WORDS for the other tables (kid phrasing, slang, synonyms) ----------------
  // Appended to each entry's `words`, so they behave exactly like the words written above.
  const MORE = {
    elements: {
      force: 'punchy|beefy strength|brawn|muscles|swole|buff|jacked|gym|workout|fists of fury|wrestle power|sumo|taekwondo|judo|jiu jitsu|mma|kickboxing|brawl|brawler|street fight|fisticuffs|raw power|pure strength|kinetic energy|momentum|thrust|oomph|wham|pow|bam|whomp|thwack',
      energy: 'chakra|qi|prana|vitality|essence|sorcery|witchcraft|wizardry|enchantment|enchanted|rune|runes|runic|glyph|sigil|power source|battery|batteries|charged up|energized|energetic|power core|life force|spirit power|mana burst|jutsu|ninjutsu|ki blast|aura farming|aura farm|vibes|good vibes|sparkle|sparkly|glimmer|shimmer|glitter magic|elixir',
      fire: 'firestorm|flare|flares|blazes|burner|bunsen|furnace|oven|kiln|forge|embers|cinder|cinders|spicy|hot sauce|chili|jalapeno|habanero|ghost pepper|sriracha|wasabi|lit|on fire|fire fire|sizzle|sizzling|roasting|toasty|scorching|searing|smoldering|kindling|matchstick|lighter|fireball magic|pyromancer|pyromancy|hellfire|brimstone|phoenix fire|dragon fire|solar flare|fire style|katon|grill|barbecue|bbq|flambe|charred|fire breath',
      ice: 'freezer|frozen solid|frostbitten|ice age|igloo ice|iceberg|ice cube|ice cubes|cold snap|subzero|sub zero|below zero|chilled|chilling|brr|brrr|frigid|wintry|winter|tundra|antarctic|north pole|south pole|frosted|frostfire|cryogenic|ice beam|ice style|frozen yogurt|slushie|slushy|popsicle|snow cone|icy cold|cold as ice|absolute zero|ice queen|ice king|shiver|shivers',
      snow: 'snowman|snowmen|snowstorm|snowdrift|snowdrifts|snowfall|snowball fight|blizzard snow|powder|slush|sleet storm|frost flakes|winter storm|snow day|snowplow|sled|sledding|ski|skiing|snowboard',
      lightning: 'thunderous|thundering|electrocute|electrocution|electrified|electrify|shocking|shocker|sparks|sparking|sparkler|jolt|jolts|zapper|zappy|zappity|amp|amps|amped|watt|watts|wattage|high voltage|power line|power lines|power outlet|outlet|socket|battery acid shock|tesla coil|stun gun|chidori|raikiri|thunder god|storm god|static shock|static electricity|livewire|live wire|kilowatt|megawatt|gigawatt|electromagnetic|conductor',
      water: 'waters|watery|aquatic|marine|nautical|underwater|deep sea|seawater|salt water|saltwater|fresh water|waterfall|waterfalls|fountain|sprinkler|faucet|tap water|bathwater|bath|bathtub water|pool|swimming pool|hot tub|jacuzzi|pond|stream|creek|rapids|whirlpool water|monsoon rain|tsunami water|hydro pump|hydropump|water gun|squirt|squirt gun|water pistol|water balloon water|soaked|drenched|dripping|drip|drips|droplet|droplets|raindrop|raindrops|dew|moisture|h2o|bubble water|splashy|splash zone|cannonball splash|surf|surfing|tidepool|lagoon|bay|gulf|reef|sea foam',
      earth: 'rocks power|earthen|earthy|terrain|landmass|bedrock|cobblestone|cobble|sandstone|limestone|marble|slate|basalt|flint|ore|minerals|mineral|crag|canyon|ravine|valley|hill|hills|mound|dirt clod|mudball|mud pie|muddy|muddy water|landslide rock|stone age|caveman power|tectonic power|continental|earthbender|earth bending|rock solid|petrified|fossil|fossils|meteor rock|rubble|debris|cement|asphalt|pavement|sidewalk|road|bricks power',
      wind: 'winds|windstorm|breezy|blustery|gusty|gusts|draft|drafty|air blast|air current|jet stream|updraft|downdraft|tailwind|headwind|air pressure|airbender|air bending|wind style|fan blast|leaf blower|blow dryer|hair dryer|hairdryer|whoosh|swoosh|woosh|zephyr|mistral|squall|air cannon|air pump|atmosphere|stratosphere|vacuum air|flatulent wind',
      poison: 'poisonous gas|poison gas|nerve gas|tear gas|toxic waste|biohazard|hazmat|radioactive sludge|sludge|smelly sock|stinky socks|stench|reek|reeking|funky|funk|gross|grossness|nasty|yucky|yuck|ew|eww|ewww|disgusting|gag|moldy|mold|mildew|spoiled|expired milk|sour milk|garbage juice|swamp|swampy|bog|marsh|sewer|sewage water|cooties|germy|germs|bacteria|infection|sickness|flu|cold germs|venomous bite|stinger|nightshade|hemlock|toxic sludge|fart cloud|farts|farting|toot|toots|gassy|stink bomb|skunk spray|dutch oven|b o|body odor|smelly feet|stinky feet',
      acid: 'acid rain|acid spit|stomach acid|lemon juice|vinegar|bleach|battery acid|sulfur|sulfuric|corrosion|melting|melts|dissolving|eat through|burning acid|acidic slime|lye',
      light: 'lights|lit up|illuminate|illumination|luminous|luminescent|bioluminescent|beam of light|ray of light|lightray|flashlight beam|spotlight|limelight|lamp light|laser light|lantern light|starlight|moonlight|daylight|sunshine|sunny|sunrise|sunset|glare|gleam|gleaming|glint|glistening|sparkling|twinkle|twinkling|dazzle|dazzling|brilliant|blinding light|pure light|light of god|angel light|paladin|holy light|smiting|righteous|righteousness|justice|judgement|judgment|purify|purifying|saint|blessing|bless|grace|aurora|northern lights|white light|lumos|solar flare light|photon power',
      shadow: 'shadows|shadowy|darkest|darker|dusk|twilight|nighttime|night time|pitch black|blackout|eclipse|solar eclipse|lunar eclipse|underworld|hades|netherworld|nether|inferno dark|wicked|villainous|malevolent|menacing|ominous|creepy|creep|scary|horror|haunting|reaper|grim reaper power|soul reaper|death god|dark magic|black magic|dark side|darkside|dark lord|sith|edgy|edgelord|emo|goth|gothic|bat signal dark|void shadow|shade realm|night terror|boogeyman power|corrupt|corrupted|corruption|cursed energy|malice|spite|sinful|forbidden|forbidden technique',
      void: 'the void|voids|empty|emptiness|nothing|zero|zeroed|erasure|annihilation|cosmic horror|eldritch|abyssal|black void|dark dimension|other dimension|dimensional|interdimensional|pocket dimension|negative space|antispace|anti matter|null zone|deletion|unmake|unmaking|hollow|hollow purple|vacuum of space|the end',
      cosmic: 'outer space|deep space|space power|spacey|galaxies|milky way|andromeda|constellation|constellations|zodiac|astronomy|astronomical|celestial power|heavens|star power cosmic|stardust|star dust|moonbeam|moonlight power|meteoric|comet power|cosmic ray|cosmic rays|gamma burst|pulsar|quasar|nova power|big dipper|orion|black star|white dwarf|red giant|solar system|interplanetary|extraterrestrial|alien tech|astronaut power|zero g|starlight cosmic',
      plasma: 'plasma ball|plasma cannon|ion beam|ion cannon|fusion core|fusion blast|arc reactor|neon light|neon lights|hyperbeam|subatomic|atom|atoms|proton|protons|neutron|electron|electrons|particle accelerator|collider|laser plasma|superheated|white hot|blue fire|blue flame|sci fi|scifi|futuristic|high tech|hi tech|tech|technology|cyberpunk',
      nuclear: 'nukes|nuked|nuking|atom bomb|atomic bomb|a bomb|h bomb|hydrogen bomb|thermonuclear|fission|nuclear reactor|reactor meltdown|meltdown|radioactive waste|glowing green|geiger|irradiate|irradiated|half life|tactical nuke|nuclear option|nuclear winter|mutant|mutated|mutation|radiation zone',
      lava: 'lavas|magma flow|magma ball|lava ball|lava lamp lava|molten rock|molten metal|liquid fire|volcanic ash|ashfall|caldera|crater|hot lava|the floor is lava|floor is lava|igneous|basalt flow|lava pit|magma chamber|hellscape|scorching rock|volcanic eruption|lava plume|brimstone rock',
      metal: 'metals|steely|iron fist|ironclad|metal pipe|lead pipe|pipe|pipes|rebar|scrap metal|scrap|junk metal|tin|tin can|aluminum|aluminium|foil|tinfoil|nickel|platinum|cobalt|chromium|alloy|magnesium|stainless|sheet metal|girder|steel beam|chain mail|chainmail|rivet|rivets|nuts and bolts|gears|gear|cog|cogs|clockwork|machine|machinery|mechanical|robo|robotics|cybernetic|metallic sound|heavy metal|metal pipe sound|steel chair',
      nature: 'natural|plantlife|flora|foliage|greenery|leafy|twig|twigs|branch|branches|bark|thicket|bush|bushes|shrub|shrubs|hedge|weeds|weed|dandelion|clover|fern|ferns|lily pad|pine|pinecone power|acorn power|sprout|sprouts|seedling|sapling|growth|overgrown|wilderness|wild|wildlife|rainforest|meadow|prairie|savanna|forest spirit|mother nature|earth mother|gaia|photosynthesis|chlorophyll|compost|fertilizer|herb|herbs|herbal|mint|basil|lettuce leaf|salad|veggie power|treehugger|tree hugger|wood style|mokuton',
      crystal: 'crystalline|crystallize|crystallized|gemstones|precious stone|jewels|jewelry|bling|diamond hands|diamond sword|crystal shard|crystal shards|glass shard|glass shards|shattered glass|broken glass|mirror shard|stained glass|opal|topaz|garnet|jade|onyx gem|obsidian shard|geode power|kyber|rhinestone|rhinestones|ice crystal',
      sound: 'sounds|soundwave|sound wave|sonic wave|sonic scream|soundblast|sound blast|loudness|louder|loudest|deafening|earsplitting|ear splitting|noisy|racket|din|clamor|bang|banging|boom sound|honk|honking|horn|air horn|airhorn|foghorn|megaphone|bullhorn|loudspeaker|subwoofer|amplifier|amp sound|stereo|beatbox|beatboxing|singing|karaoke|opera|choir|anthem|chant|hum|humming|kazoo noise|vuvuzela|vibrato|bass drop|bass boosted|feedback|reverb|cacophony|yodel|yodeling|whistling|clang|clank|crash cymbal|gong|ding|dong|ring ring|alarm|alarm bell|fire alarm|tuning fork|vibration|vibrate|vibrating|frequency|decibel|decibels|soundtrack|song attack|music note|music notes|melody|rhythm|tune|jingle|lullaby song|harmonica',
      psychic: 'psycho|psionic|psionics|mind blast|mind power|brain power|brainwave|brainwaves|big brain|galaxy brain|200 iq|iq|smart|genius|mind reading|mind read|read minds|telepath|telepathic|clairvoyance|precognition|third eye|hypnotic|hypnotized|trance|mesmerize|mesmerizing|mind games|gaslight|brainwash|brainwashing|mental attack|headache|migraine|psyche|psych|jedi mind trick|force choke|the force|telekinetic power|esper|spoon bending|mental breakdown|brain freeze psychic|mind melt|psy|psybeam|psychokinesis|levitation mind|astral projection|aura reading',
      time: 'timeline|times|timer|countdown|stopwatch|alarm clock time|chronos|chronomancy|time magic|time machine|time traveler|time loop|groundhog day|deja vu|paradox|time paradox|fast forward|slowmo|slow mo|bullet time slow|time skip|timeskip|ancient|prehistoric time|medieval|olden days|tomorrow|yesterday|clockwork time|sands of time|hour|minute|seconds|eternity|eternal|forever|aging|age|old age|reverse aging|time out|timeout',
      gravity: 'gravitation|gravity wave|gravity waves|heavier|heaviest|weighty|weighted|weigh down|weighed down|ton of bricks|tons|anchor|anchors|crushing weight|pressure crush|compress|compression|squash|squish|squished|flatten|flattened|pancake them|black star gravity|neutron star|dense|density|mass effect|g force|gforce|weightless|zero gravity well|newton|apple gravity|falling|fall down|pull down',
      sand: 'sands|sandbox|sand castle sand|sandpaper|grit|gritty|grain|grains|dust cloud|dusty|dust|desert storm|dry|arid|mirage|oasis|camel desert|tumbleweed sand|beach|beach sand|sand trap|hourglass sand|sandman|sand blast|sandblast|sand coffin|sand tomb|sand burial',
      steam: 'steaming|steamed|vapour|vaporize|vaporized|evaporate|evaporation|condensation|haze|hazy|murky|smoggy|kettle|teapot|tea kettle|hot spring|hot springs|geyser steam|pressure cooker|steam engine|steampunk|clouds|cloud cover|thundercloud|fogbank|fog machine|dry ice',
      magnet: 'magnets|magnetized|magnetize|magnetic field|electromagnetism|north pole magnet|south pole magnet|lodestone|iron filings|attraction|attracting|repulsion|repelling|polar|magneto power|horseshoe magnet|fridge magnet',
      candy: 'candies|sweets|sweetie|sweetness|sugar rush|sugar high|candyland|candy land|gumdrop|gumdrops|jellybean|jellybeans|jelly beans|licorice|toffee|fudge|nougat|taffy|bonbon|truffle|sherbet|gelatin|jello|custard|pudding|whipped cream|icing|glaze|glazed|sugarcoat|sugar coated|sugarplum|candy crush|sweet tooth|treat|treats|trick or treat|halloween candy|dessert storm|ice cream sweet|milkshake|smoothie|soda pop|pop rocks|sour candy|sour patch|warhead|warheads',
      rainbow: 'rainbows|all the colors|every color|multicolored|multi colored|kaleidoscope|spectrum|full spectrum|iridescent|holographic|holo|pastel|neon rainbow|tie dye|tiedye|double rainbow|rainbow road|unicorn power|sparkle rainbow|rgb|gamer rgb|rgb lights|disco ball',
      ghost: 'ghosts power|ghostly power|spooks|spooked|boo|booo|haunting spirit|apparition|phantasm|specter power|spectre|spirit realm|afterlife|beyond the grave|graveyard|cemetery|tombstone|grave|crypt|tomb|séance|seance|ouija|possess|possessed|possession|soul power|souls|soul eater|ghost town|ectoplasmic|wisp|will o wisp|ghost fire|ghostfire|hollow soul|lost soul',
      explosive: 'explosives|exploded|explodes|blow it up|blew up|blown up|kapow|kablooey|kaboomy|ka boom|ka pow|badaboom|boom boom|bang bang|blammo|blam|demolition|demo charge|nitro|nitroglycerin|gunpowder|black powder|powder keg|fuse|lit fuse|blasting cap|detonator|detonation charge|firecracker|firecrackers|bottle rockets|roman candle|m80|cherry bombs|explody|exploding barrel|red barrel|creeper explosion|chain reaction|combustion|combustible|volatile|unstable|ticking|tick tick boom|time bomb',
      slime: 'slimes|slimed|slimeball|slime ball|gooey goo|goop|gunk|gloop|glop|sludge slime|muck|mucky|grime|grimy|ooey gooey|jiggly|jelly blob|gelatinous|blobby|snotty|boogers|loogie|spit wad|spitball|drool|slobber|saliva|ectoplasm slime|silly putty|putty|playdough|play dough|clay slime|bubblegum slime|glue gun|honey trap|tar|tar pit|oil slick|oil|grease|greasy|mud slime',
      bubble: 'bubbled|bubbling|bubble bath|bubble wrap|bubblewrap|foamy|lather|suds|sudsy|soap bubble|soap bubbles|fizzing|fizzle|carbonated|seltzer|sparkling water|champagne|bubble tea|boba|balloon bubble|blow bubbles|bubble gum bubble|froth|frothy|whipped|airy bubble|pop|popping|pop pop',
      digital: 'digitize|digitized|pixelated|pixel art|8bit|8 bits|16 bit|bits|bytes|byte|megabyte|gigabyte|hacked|hacking|hacks|cheats|exploit|exploits|code red|source code|coding|programmer|program|software|hardware|firewall code|malware|ransomware|trojan|spyware|computer virus|blue screen|bsod|crash code|error 404|404|not found|syntax error|null pointer|segfault|lagging|laggy|lag spike|ping|high ping|packet loss|wifi|wi fi|bluetooth|internet|online|cyberspace|virtual|virtual reality|vr|ai|artificial intelligence|algorithm|robot brain|terminal|console|command line|keyboard smash|ctrl alt delete|ctrl z|alt f4|undo|copy paste|ctrl c|ctrl v|delete key|reboot|restart|update|patch|download|upload|loading|buffering|spinning wheel|qr code|barcode|emoji|emojis|meme|memes|dank meme|glitched|glitching|corrupted file|rgb gaming|gamer|gaming|noob|newb|nub|pro gamer|speedrun|speedrunner|respawn|checkpoint|save file|npc energy|hitbox|aimbot|wallhack|cheater',
      smoke: 'smokey|smoked|smoking gun|smoke cloud|smoke puff|puff|puffs|puff of smoke|ashes|ashy|cinder smoke|exhaust|exhaust fumes|fumes|fume|soot cloud|charcoal|coal|campfire smoke|smoke signal|smoke ring|vapor smoke|ninja smoke|poof|vanish smoke|smog cloud|smoke machine|fog of war|incense',
      love: 'lovely|loving|lover|loved|adore|adoring|sweetheart|darling|crush|heart eyes|hearts eyes|smooch|smooches|mwah|xoxo|kisses|kissy|blow a kiss|flirt|flirty|flirting|rizz|rizzler|rizz up|w rizz|unspoken rizz|charm|charming|charisma|wink|winking|compliment|compliments|wholesome|uwu|owo|kawaii|aww|awww|cutie|cuteness|cuteness overload|puppy eyes|puppy dog eyes|teddy bear hug|group hug|bear hug love|friend|friends|friendly|best friend|bff|bestie|besties|be friends|peace|peace and love|peaceful|cupid|love letter|love potion|valentines|valentines day|chocolate heart|pink heart',
      dream: 'dreams|dreaming|dreamland|dream world|daydream|daydreaming|fantasy|imagination|imagine|imaginary|sleepwalk|sleepwalking|bedtime|bed time|nighty night|goodnight|good night|counting sheep|sheep counting|sandman dream|nightcap|siesta|hibernate|hibernation|coma|knocked asleep|sleep spell|sleep powder|sleeping gas|lullaby magic|dream catcher|dreamcatcher|cloud nine|surreal|trippy|psychedelic|hallucinate|hallucination|delulu|delusional|mirage dream|pillow|pillows|blanket fort|cozy|comfy|snuggle|snuggly',
      chaos: 'chaotic energy|chaos energy|randomness|randomize|randomized|random chance|rng|luck|lucky|dice roll|roll the dice|gamble|gambling|coin flip|coinflip|wildcard|wild card|wacky waving|zany|kooky|loony|looney|cuckoo|nutty|nuts|bonkers mode|unhinged|deranged|feral|goblin mode|gremlin|gremlin mode|mischief|mischievous|shenanigans|tomfoolery|nonsense|gibberish|absurd|ridiculous|bizarre|weird|weirdo|strange|odd|funky chaos|spaghetti code|skibidi|skibidi toilet|ohio|only in ohio|brainrot|brain rot|gyatt|fanum|sussy|sus|amogus|bruh moment|yeehaw|chungus|big chungus|meme magic|cursed image|cursed|derp|derpy|herp derp|wombo combo|wombo|yolo|lol|lmao|rofl|xd|hehe|haha|hahaha|kekw|pog|poggers|pogchamp|bazinga|cowabunga|leeroy|leeroy jenkins|banana mode|random button|chaos emerald|mayhem mode|pandemonium|bedlam|tumult|riot|rampage|frenzy|frenzied',
      paper: 'papers|paper airplane|paper plane|paper cut|papercut|papercuts|sheet of paper|notebook paper|loose leaf|printer paper|post it|post it note|sticky note|sticky notes|notebook|notebooks|textbook pages|essay|essays|worksheet|worksheets|book report|test|tests|exam|exams|pop quiz|quiz|quizzes|assignment|assignments|detention slip|hall pass|permission slip|receipt|receipts|scroll|scrolls|parchment|papyrus|paper mache|papier mache|crumpled paper|paper ball|spitball paper|tissue paper|wrapping paper|gift wrap|magazine|comic|comics|manga|novel|dictionary words|encyclopedia|library|cardboard box',
      flower: 'flowers|flowery|floral|bouquet|bouquets|blossoms|petal storm|petal dance|flower power|flower crown|garden flowers|orchid|orchids|daffodil|daffodils|marigold|carnation|peony|hydrangea|poppy|poppies|lotus|jasmine|magnolia|dahlia|iris flower|bluebell|buttercup|forget me not|wildflower|wildflowers|pollen cloud|nectar|perfume|perfumes|fragrance|potpourri|flower petal|rose petal|rose petals|thousand petals|senbonzakura',
      blood_moon: 'blood|bloody|bloodmoon|red moon|bloodlust|blood magic|bloodbender|crimson moon|ruby moon|scarlet moon|hemo|dracula|nosferatu|vampire lord|fangs of the night|life drain|sanguine',
      red: 'crimson red|scarlet red|ruby red|cherry red|blood red|maroon|burgundy|rose red|redder|reddest',
      blue: 'sky blue|baby blue|royal blue|cobalt blue|sapphire blue|ocean blue|blueberry blue|bluer|bluest|cerulean',
      green: 'lime green|neon green|forest green|emerald green|mint green|olive|olive green|grass green|greener|chartreuse|jade green',
      purple: 'lavender purple|plum|grape|grape purple|mauve|orchid purple|royal purple|eggplant purple|amethyst purple',
      pink: 'bubblegum pink|baby pink|salmon pink|blush|rosy|neon pink|flamingo pink|pinkish|hot pinks',
      gold: 'golden yellow|lemon yellow|banana yellow|mustard|blonde|gold plated|goldenrod|sunflower yellow|shiny gold',
      orange: 'peach|apricot|coral orange|pumpkin orange|carrot orange|neon orange|burnt orange|bronze orange',
      white: 'snow white|pearly|cream|creamy white|milky|platinum white|chalk white|whiter|whitest|bone white|ghost white',
      black: 'pitch black color|charcoal black|coal black|midnight black|inky|ink|raven black|darkest black|blacker|blackest|obsidian black',
      cyan: 'aquamarine|seafoam|sea green|robin egg|electric blue|ice blue',
    },
    forms: {
      punch: 'punches|punching|punched|fists|fisted|knuckle sandwich|bop|bops|boop|bonk punch|sock them|sock him|pow punch|one two punch|one two|right jab|left jab|cross punch|overhand|superman punch|giant fist|iron fist punch|meteor punch|serious punch|normal punch|consecutive normal punches|uppercut punch|gut punch|body blow|haymakers|sucker|knuckle duster|brass knuckles|boxing glove punch|wind up punch|charged punch|focus punch|mega punch|comet punch|fire punch|ice punch|thunder punch|bullet punch|drain punch|shadow punch|dynamic punch|power fist|power punch|smash punch|bash punch|clobber punch|wallop punch|thump punch|whomp punch|noogie|wedgie|nose punch|punchy punch',
      uppercut: 'upper|uppercuts|dragon punch|rising dragon|tiger uppercut|sky uppercut|jaw breaker|jawbreaker|chin music|launcher punch|rising fist',
      kick: 'kicks|kicking|kicked|stomps|stomping|stomped|curb stomp|tornado kick|hurricane kick|helicopter kick|scissor kick|split kick|jump kick|jumping kick|high kick|low kick|side kick|back kick|spinning kick|spinning back kick|crescent kick|donkey kick|mule kick|knee kick|shin kick|soccer kick|punt|field goal|bicycle|lightning kick|falcon kick|thunder kick|fire kick|ice kick|leg drop|legdrop|stomp on|boot to the head|this is sparta|sparta kick|trip|tripping|trip them|foot|feet|toe|toes|heel|heel kick|ankle|shin|kneecap',
      slap: 'slaps|slapping|slapped|smacks|open hand|open palm|b slap|wet fish slap|fish slap|trout slap|glove slap|slap fight|smackdown|flick|flicks|finger flick|forehead flick|wet willy|swat|swats|bop on the head',
      headbutt: 'headbutts|head butts|headbutting|bonks|bonked|bonking|bonk bonk|skull crack|head smash|helmet bash|forehead|noggin|noggin knocker|coconut head|head bang|headbang|headbanging|bonk him|bonk her|bonk them|bonk it',
      elbow: 'elbows|knees|knee strikes|flying knee|knee to the face|elbow strike|elbow smash|chops|chopping|judo chop|hand chop|chop chop|knife hand|palm thrust|palm smash|pokes|poking|poke them|finger poke|eye gouge|pinch|pinches|pinching|wet willy poke|tickles|tickling|tickle attack|tickle fight|nudge|elbow nudge|shove strike|pressure point|nerve strike|five point palm',
      combo: 'combos|combo attack|combination|combo breaker|ultra combo|mega combo|infinite combo|hundred hand slap|thousand punches|million punches|machine gun punch|machine gun punches|gatling punch|gatling|ora|oraoraora|ora ora ora|muda muda|mudamuda|muda muda muda|dora dora|ari ari|flurry of blows|flurry of punches|punch flurry|barrage of punches|rapid fire punches|rapid strikes|blitz|beatdown combo|pummeling|pummeled|clobbering|smash combo|chain attack|chain combo|juggle combo|air combo|rush attack|omnislash|omni slash|onslaught|assault|full assault|everything at once|all out attack|all out|go ham|go crazy|go nuts|kitchen sink|hit them with everything',
      bite: 'bites|biting|chomps|chomping|chomped|nom|nom nom|nomnom|munch|munching|crunch|crunching|snap jaws|jaw|chompers|teeth|tooth|vampire fangs|sink teeth|eat them|eat him|eat her|devour them|devour|gobble|gobble them|swallow them whole|snack on them|crunch time',
      claw: 'clawing|clawed|scratches|scratching|scratched|swipes|swiping|slashing claws|claw swipe|claw attack|cat scratch|kitty scratch|fury swipes|tiger claw|bear claw|eagle claw|dragon claw|wolf claw|nails scratch|fingernails|scrape|scraping|rake claws|shred|shredding|shredded|tear|tearing|rip|ripping|rip and tear',
      tackle: 'tackles|tackling|tackled|body slam charge|shoulder bash|shoulder tackle|football tackle|linebacker|blitz tackle|spear charge|rams|ramming|headfirst|head first|bull charge|charge into|charging|charges|stampede|rushing|run at|run through|barrel into|barrel roll|body tackle|flying tackle|crash into them|dash|dashing|dash at|lunge at|pounce|pounces|pouncing|jump on|jump on them|leap at|dive at|belly bump|chest bump',
      grab: 'grabs|grabbing|grabbed|grapples|grappling|catch|catches|seize|snatch|snatches|clutch|clutches|squeeze|squeezing|hug them|choke|chokehold|choke hold|sleeper hold|full nelson|half nelson|armbar|arm bar|leg lock|ankle lock|submission|submission hold|tap out|pin|pinned|pin down|wrestling move|suplexes|german suplex|stunner|powerbomb|power bomb|spinebuster|dragon suplex|giant swing|airplane spin|swing them|swing them around|throw him|throw her|toss them|toss him|hurl them|yeet him|yeet her|yeet them off|pick him up|lift them up|yeet|yeets|yeeted|yeet him off|yeet them off',
      slam: 'slams|slamming|slammed|smashes|smashing|smashed|body slams|bodyslam|ground smash|ground pounding|pound the ground|butt stomp|butt drop|belly slam|elbow drop slam|flying elbow|leg slam|hammer down|dunk|slam dunk|dunk on|dunked on|posterize|meteor smash|spike|spiked|crash down|crashing down|fall on them|sit on them|sit on him|squash them|flatten them|pancake|super smash|hulk slam|titan slam|earth smash',
      blade: 'swords|blades|slashes|slashing|slashed|slices|slicing|sliced|cuts|cutting|stabs|stabbing|stabbed|katanas|sabers|longsword|long sword|broadsword|greatsword|great sword|shortsword|short sword|zweihander|buster sword|master sword|keyblade|energy sword|beam saber|plasma sword|laser sword|flame sword|fire sword|ice sword|thunder sword|blood sword|shadow blade|soul blade|holy sword|demon sword|cursed sword|samurai sword|ninja sword|pirate sword|wooden sword|foam sword|pool noodle sword|butter knife|steak knife|pocket knife|swiss army knife|switchblade|kunai slash|blade dance|sword dance|sword slashes|iai|iaido|quick draw|one slash|thousand cuts|death by a thousand cuts|getsuga|getsuga tensho|fang slash|crescent slash|air slash|wind slash|x slash|cross slash|spin slash|whirlwind slash|helm splitter|slice and dice|chop them up|fencing|fence|en garde|touche|thrust|thrusts|pierce|piercing|impale|skewer|shank|shiv',
      hammer: 'hammers|hammering|hammered|mallets|war hammer|ban hammer|banhammer|thor hammer|squeaky hammer|toy hammer|gavel|judge gavel|meat tenderizer|rolling pin smack|baseball bats|cricket bat|bat swing|swing bat|homerun bat|home run swing|home run|golf club|golf swing|hockey slap shot|tennis racket smack|paddle|paddles|oar|shovel smack|frying pan smack|cast iron pan|cast iron skillet|skillet|wok|pot lid|ladle|spatula|plank|two by four|2x4|lead pipe smack|wrench smack|bonk stick|bonk bat|club smash|mace swing|morning star|flail swing|maul swing|staff spin|bo staff spin|quarterstaff|walking stick|cane|umbrella smack|broomstick|broom smack|mop smack|nunchaku|tonfa|baton|nightstick|billy club|police baton|bat bonk',
      axe: 'axes|axing|hatchet|tomahawk|battleaxe|double axe|lumberjack axe|fire axe|pickaxe swing|pick axe|ice axe|cleaver|meat cleaver|guillotine|scythes|death scythe|grim scythe|reap|reaping|harvest|harvester|polearm|poleaxe|bardiche|naginata|guandao|executioner',
      whip: 'whips|whipping|whipped|lashes|lashing|lashed|chain whip|bullwhip|bull whip|cat o nine tails|leather whip|electric whip|fire whip|thorn whip|vine lash|rope swing|lassos|lassoing|lasso them|yo yo string|jump rope|jumprope|skipping rope|chains of|chain attack whip|kusarigama|meteor hammer|grappling chain|hookshot|hook shot|grapple beam|tongue|tongue lash|frog tongue|lick|licks|licking|slurp|tail|tail whip|tail swipe|tail slap|tail smack|tentacle slap|noodle whip|spaghetti whip|licorice whip|jump rope whip|wet towel|towel snap|towel whip|rat tail|rattail|belt|belt whip',
      spear: 'spears|javelins|lances|tridents|pikes|harpoons|spear throw|spear toss|javelin throw|impaler|gungnir|longinus|halberd thrust|spearhead|poke spear|pointy stick|sharp stick|stick spear|pencil spear|toothpick|skewer stick|kebab',
      orb: 'balls|orbs|spheres|energy orb|power orb|magic orb|plasma orb|fire orb|ice orb|water orb|shadow orb|dark orb|light orb|ki ball|ki blast|ki blasts|energy blast|energy blasts|energy shot|power shot|power ball|magic missile|magic bolt|arcane bolt|mana bolt|spell bolt|spirit ball|aura sphere|aura ball|focus blast|shadow ball|energy bomb|big bang|big bang attack|death ball|kikoho|masenko|galick gun|special beam|destructo disc|kienzan|chi ball|chi blast|fireballs|ice balls|iceball|waterball|water ball|mud ball|mudball|slime ball shot|goo ball|gooball|spitball shot|snot rocket|loogie shot|hairball|furball|wad of gum|gum wad|pea|peas|pea shooter|peashooter|bb|bbs|bb gun|foam dart|paintball|paintballs|airsoft|pellets|buckshot|bullets|shots|shooting|shoots|blasting shot|blaster shot|blaster bolt|plasma shot|plasma bolt|plasma ball shot|cannon ball|cannonballs|cannon shot|tank shell|shell|shells|round|rounds|ammo|ammunition|gun|guns|pistol|revolver|rifle|shotgun|minigun|mini gun|machine gun|gatling gun|uzi|sniper rifle|hand cannon|six shooter|flintlock|musket|blunderbuss|laser pistol|water gun shot|squirt gun shot|potato gun|potato cannon|t shirt cannon|tshirt cannon|confetti cannon|glitter bomb shot',
      bolt: 'bolts|lightning strike|lightning strikes|thunder strikes|thunderbolts|lightning bolts|zeus|zeus bolt|wrath of zeus|god bolt|sky strike|sky bolt|bolt from the blue|strike from above|thunder god strike|call lightning|lightning call|thor strike|electric strike|shock strike|kirin|lightning from the sky',
      arrow: 'bows|bow and arrow|longbow|long bow|shortbow|compound bow|recurve|archer shot|archery|arrow rain|arrow storm|fire arrow|flaming arrow|flaming arrows|ice arrow|poison arrow|exploding arrow|explosive arrow|trick arrow|light arrow|magic arrow|piercing arrow|crossbows|ballista|harpoon gun|dart gun|blow dart|blowgun|blow gun|tranquilizer|tranq dart|tranq|syringe|syringes|needle shot|pin shot|sewing needle|thumbtack|thumbtacks|push pin|staple|staples|stapler shot|toothpicks|quills shot|porcupine quills|cactus needles|cactus spikes|sniper shot|headshot|head shot|no scope|noscope|360 no scope|quickscope|quick scope|marksman|bullseye|bulls eye|aim|aimed|aiming|precise shot|lock on|homing arrow',
      shards: 'shard|spikes shot|spiky|spiked balls|caltrops|thorns shot|ice shards|ice spikes|ice daggers|crystal shards shot|glass shards shot|knives throw|throwing knives|throwing knife|throwing stars|stars throw|shurikens|kunais|blades storm|blade storm|razor wind|razor leaf|razor leaves|leaf blade|leaf storm|petal blizzard|feather|feathers|feather darts|scales|fish scales|teeth shot|nail gun|nailgun|nails shot|screws|bolts and nuts|shrapnel|splinter|glitter shot|sprinkle shot|sprinkles shot|confetti shot|paper cuts|cards shot|card throw|playing cards throw|razor cards|bullet hell|bullet storm|danmaku|spread shot|scatter shot|shotgun blast|buckshot spread|frag|fragmentation|hail of bullets',
      missile: 'missles|misiles|rockts|homing missiles|heat seeking|heat seeker|guided missile|cruise missile|ballistic missile|nuclear missile|nuke missile|warhead|warheads missile|rocket barrage|rocket volley|rocket punch missile|torpedoes|sea torpedo|bazookas|rocket launchers|grenade launcher|missile launcher|missile pod|missile swarm|micro missiles|macross missile|fireworks rocket|firework rockets|bottle rocket launch|model rocket|rocket propelled|jet propelled|smart bomb|drones|drone|kamikaze drone|attack drone|quadcopter',
      bomb: 'bombed|bombing|bombs away|grenades away|frag grenade|stun grenade|smoke grenade|flash grenade|holy hand grenade|sticky grenade|plasma grenade|impact grenade|mines|land mine|proximity mine|c4 charge|remote bomb|time bombs|cartoon bomb|round bomb|water balloons|paint balloon|egg bomb|stink bombs|glitter bombs|glitter bomb|dirt bomb|mud bomb|snow bomb|ice bomb|fire bomb|firebomb|cluster bomb|smoke bombs|ink bomb|ink blob|squid ink|ink splat|splat|splatter|paint bomb|paint splat|sticky bombs|banana bomb|holy grenade|pinecone bomb|pumpkin bomb|potato bomb|hot potato|exploding pumpkin|exploding watermelon|bowling bomb',
      disc: 'discs|disks|frisbees|boomerangs|chakrams|buzzsaws|saw|saws|circular saw|ring saw|spinning blade|spinning blades|spinning disc|cd|cds|dvd|vinyl|record|records|vinyl record|plate|plates|paper plate|dinner plate|plate throw|hubcap|hubcaps|manhole cover|pizza cutter|ring throw|halo ring|halo throw|throwing ring|spinning top throw|hat throw|razor hat|top hat throw|shield toss|discus|discus throw|tossing disc|flying disc|flying plate|sawblades|tire|tires|wheel|wheels|rolling wheel|donut throw|bagel throw|record throw|coaster|coasters',
      beam: 'beams|lasers|lazers|laserbeam|laser beam|lazerbeam|laser blast|laser blaster|laser cannon|laser shot|rays|death beam|deathray|heat ray|heat vision|eye beams|eye beam|optic blast|optic beam|lasers from my eyes|laser vision|x ray|xray|xray vision|gamma ray|gamma rays|mega laser|giga laser|giga beam|ultra beam|super beam|hyper laser|final flash|galick|masenko beam|special beam cannon|makankosappo|big laser|huge laser|charged laser|charge beam|wave beam|ice beam|fire beam|aurora beam|solar ray|sunbeam ray|moon beam|lunar beam|star beam|spirit beam|soul beam|psybeam|signal beam|tractor ray|transmogrifier|stun ray|stun beam|confuse ray|sleep ray|growth ray|ray of frost|ray of fire|lightsaber beam|plasma beam|plasma ray|ion ray|photon beam|photon cannon|mega cannon|arm cannon|hand cannon beam|wave cannon|buster|mega buster|charge shot|charged shot|beam cannon|beam rifle|beam sword|mouth beam|mouth laser|nose laser|finger laser|finger beam|chest beam|chest laser|unibeam|repulsor|repulsor blast|blaster beam',
      breath: 'breathes fire|breath of fire|breathe fire|fire breath|ice breath|frost breath|frozen breath|poison breath|toxic breath|stink breath|bad breath|morning breath|garlic breath|onion breath|dragon roar breath|exhales|blowing|blow on them|blow at|huff and puff|huff|puff breath|spitting|spits|spit fire|spit acid|acid spit|venom spit|spittle|spray paint|spray can|spray bottle|bug spray|hairspray|hair spray|pepper spray|perfume spray|deodorant|aerosol|mister|squirt bottle|fire extinguisher|extinguisher|leaf blower blast|blowtorch|blow torch|flamethrowers|flame thrower|burping|burps|belch|belching|mega burp|sneezes|sneezing|achoo|ah choo|coughing|coughs|throwing up|throw up|barf|barfing|hurl chunks|projectile vomit|upchuck|spew|spewing|geyser spew|garden hose spray|hose them|power wash|pressure washer|power washer',
      explosion: 'explosions|exploding|exploded|blowing up|blows up|blow them up|blow him up|go boom|goes boom|big boom|huge explosion|mega explosion|giga explosion|ultimate explosion|final explosion|explosion magic|explosion spell|nuclear explosion|atomic explosion|nuclear blast|atomic blast|mega blast|kaboom explosion|ka boom|bada boom|boom shakalaka|blast radius|shock and awe|self destruction|self destructs|selfdestruct|kamehameha explosion|supernova blast|star explosion|big bang explosion|universe explosion|planet explosion|planet buster|world ender|dynamite explosion|tnt explosion|creeper|creeper blast|exploding|implode|implodes|imploding|collapse|combust|spontaneous combustion|pop them|popped|burst open|bursting|eruption blast|volcano blast|firework show|fireworks show|finale|grand finale',
      shockwave: 'shockwaves|shock waves|sonic booms|sound barrier|breaking the sound barrier|boom wave|pressure wave|blast wave|force wave|force pulse|force palm|force blast|push wave|kinetic wave|repulse wave|repel wave|aftershock|aftershocks|ripple|ripples|stomp wave|war stomp|thunder stomp|clap wave|hand clap|clapping|claps|thunderous clap|clap of thunder|clap back|roar|roars|roaring|battle cry|war cry|kiai|yell wave|scream wave|screaming|screams|shriek|shrieks|shrieking|howl|howls|howling|bellow|fus ro dah|fus|unrelenting force|dragon shout|shout wave|holler|yelling|shouting|emp blast|emp wave|electromagnetic pulse|shock pulse|nova pulse|ring of fire wave|halo wave|expanding ring|bass wave|sub bass|bass cannon|speaker blast|drop the bass|vibe check|vibe|vibes check',
      storm: 'storms|stormy|thunderstorms|thunder storm|electric storm|lightning storms|hail|hailstones|hailstone|hail storm|sleet storm|ice storm|fire storm|meteor storm|acid storm|acid rain|blood rain|frog rain|cats and dogs|raining cats and dogs|downpour storm|squall line|supercell|tempests|thunderhead|dark clouds|storm cloud|stormcloud|storm clouds|gloomy clouds|nimbus|cumulonimbus|weather control|weather machine|control the weather|summon a storm|summon the storm|call the storm|perfect storm|eye of the storm|tropical storm|nor easter|derecho|monsoon season|cyclone storm|raining|rainy|drizzle|drizzling|sprinkle rain|precipitation|rain dance',
      cage: 'cages|caged|trapped|traps|trapping|imprisoned|jail cell|prison cell|lock them up|locked up|locked|lock|lock him in|lock her in|lock them in|lock him up|lock her up|lock him|lock her|lock them|padlock|chained up|chain them|tie up|tied up|tie them up|rope them|hogtie|duct tape|tape them|taped|wrap them up|mummify|mummified|cocoon them|web them|spiderweb|spider webs|cobweb|cobwebs|net them|fishing net|butterfly net|nets|bubble prison|ice prison|ice cube|ice cube prison|ice coffin|freeze in ice|frozen in ice|freeze him|freeze her|freeze it|freeze solid|block of ice|crystal prison|amber|trapped in amber|stone prison|earth prison|vine prison|glass box|jar|mason jar|in a jar|bottle them|in a bottle|cage match|sealed|sealing|seal them|sealing jutsu|containment|contain|containment field|force cage|forcefield cage|stasis|stasis field|freeze frame|hold person|hold them|holding|grip|vice|vise|clamp|bear trap|mouse trap|mousetrap|rat trap|fly trap|lobster trap|glue trap|sticky trap trap|pitfall|pit trap|trapdoor|trap door|quicksand trap|sand trap trap|tar trap|honey trap trap|lasso trap|hold still|domain expansion|domain|infinite void|malevolent shrine|unlimited void',
      curse: 'curses|cursing|hexes|hexed|jinxed|jinxes|whammy|evil eye|stink eye|bad juju|juju|voodoo doll|voodoo curse|witch curse|witchcraft curse|dark curse|ancient curse|mummy curse|pharaoh curse|frog curse|toad curse|chicken curse|pig curse|turn them into a frog|turn him into a frog|turn her into a frog|turn them into a chicken|turn him into a chicken|turn them into|turn him into|turn her into|make him|make her|make it|transmute|transmutation|transfigure|transfiguration|polymorph them|hex them|jinx them|curse them|curse him|curse her|bad mojo|mojo|misfortune|unlucky|curse of|baleful|spellbind|spellbound|bewitch|bewitched|charm them|charm spell|enchant them|confusion spell|silence|silenced|mute|muted|mute them|stupefy|petrificus|expelliarmus|disarm|disarmed|disarm them|nerf them|debuff them|weakness|weakness potion|shrink spell|sleep curse|death mark|marked for death',
      gravitywell: 'gravity wells|gravity pull|gravity push|gravity bomb|gravity hole|gravity field crush|zero g field|anti gravity|antigrav|telekinesis lift|telekinetic lift|lift them up into the air|float them up|make them float|levitate him|levitate her|levitating|hover them|suspend|suspended|force lift|force pull|force push them|force grab|tractor beams|magnet beam|magnetic pull field|super magnet|giant magnet|pull them in|pull them close|yank them|reel them in|drag them in|almighty push|shinra tensei|planetary devastation|chibaku tensei|gravity crush field|crush them|squish them|squash field|compress them|press them down|weigh them down|pin them down|make them heavy|heavy gravity|10x gravity|100x gravity|gravity room|gravity chamber',
      timestop: 'time stops|stops time|stopped time|stopping time|freeze time itself|freeze frame time|time freeze spell|halt time|pause time|paused|pause game|pause the game|pause menu|frozen time|time standstill|standstill|za warudo toki yo tomare|toki yo tomare|the world stop|stop the world|world stop|time skip attack|king crimson|erase time|slow down time|slow time down|bullet time|slowmotion|slow motion time|time slow|rewind|rewinds|rewinding|reverse time|turn back time|go back in time|undo time|time reversal|chrono break|chronobreak|chrono stop|time bubble|stasis time|lag switch|lagswitch|frame freeze|freeze the clock|stop the clock|stop watch|stopwatch freeze|time lock|time prison',
      meteor: 'meteors|meteorites|asteroids|asteroid strike|asteroid impact|meteor strike|meteor impact|comet strike|comet crash|falling stars|shooting stars|star fall|starfall|star rain|sky fall|skyfall|moon fall|moonfall|drop the sun|crash the moon|moon crash|moon smash|planet drop|planet crash|planet smash|drop a planet|throw a planet|throw the moon|throw the sun|space rocks|space junk|satellite drop|satellite crash|space station drop|death star|death from above|orbital|orbital laser|orbital cannon|orbital bombardment|kinetic bombardment|rods from god|nuke from orbit|airstrikes|air raid|bomber|bombers|bombing raid|b52|stealth bomber|fighter jet strike|meteor swarm|meteor rain|meteorain|dino extinction|extinction event|chicxulub|impact event|impact crater|deep impact|armageddon rock|tunguska',
      rain: 'raining down|rained|rains down|rain on them|rain on him|downfall|it is raining|its raining|rain of|shower of|showers|cascade|cascading|torrent of|deluge|hailing|hail down|pelt|pelting|pelted|bombard|bombarding|bombardment|barrage from above|from the heavens|fall on|falls on|falling from|drop from the sky|dropped|dropping|drops of|sprinkle|sprinkles of|airdrop|air drop|supply drop|care package|parachute|parachutes',
      pillar: 'pillars of|columns|stone pillar|rock pillar|earth pillar|ice pillar|fire pillar|pillar of fire|pillar of light|light pillar|lava pillar|crystal pillar|stalagmites|stalactite|stalactites|spire|spires|spikes from the ground|ground spikes|earth spikes|rock spikes|ice spikes from below|thorn spike|thorns from the ground|spike trap|spike floor|erupting|eruptions|geysers|fountain burst|lava geyser|volcanic pillar|volcano eruption|erupt from below|rise up|rising|uprise|launch pad|trampoline launch|spring trap|springboard|pogo|pop up|pops up|jack in the box spring|totem|totems|totem pole|tower up|rock tower|statue rise|monoliths|megalith|stonehenge|obelisks|stele',
      quake: 'earthquakes|quakes|quaking|tremors|shake|shakes|shaking|shook|rumble|rumbling|rumbles|aftershock quake|seismic wave|fault line|faultline|crack open|crack the earth|crack the ground|split the earth|ground split|ground crack|fissures|chasm|crevasse|abyss crack|sinkholes|cave in|cave ins|collapse ground|ground collapse|magnitude|richter|richter scale|9.0 earthquake|10.0 earthquake|earth shatter|earthshatter|earthshaker|earth shaker|seismic toss|seismic slam|world quake|tectonic plates|continental drift|stomp quake|titan stomp|giant stomp|elephant stomp|dino stomp',
      vines: 'vine|vined|vine grab|vine attack|vine trap|vines from the ground|roots from the ground|root grab|root bind|root snare|entangling roots|entangle roots|tangle vines|thorny vines|thorn bush trap|bramble|brambles|briar|briars|creeper vines|creepers|ivy grab|kelp|kelp grab|tendrils|tendril|feelers|hands from below|skeleton hands|zombie arms|undead hands|grabbing hands|ghost hands|shadow hands|shadow tendrils|dark tendrils|tentacle grab|tentacle attack|octopus arms|squid arms|kraken grab|giant beanstalk|jack and the beanstalk|wood release|tree roots|root attack|plant attack|plant monster attack|man eating plant|flytrap bite|vine swing',
      blackhole: 'black holes|blackholes|singularities|wormholes|event horizons|vortexes|vortices|portals|portal gun|open a portal|nether portal|end portal|warp portal|warp gate|stargate|rifts|dimensional rift|tear in space|tear in reality|space tear|hole in space|hole in reality|reality tear|reality warp|reality bending|spaghettification|spaghettify|gravitational collapse|supermassive|supermassive black hole|quasar hole|void hole|dark hole|abyss hole|bottomless pit|endless pit|pit of doom|vacuum hole|drain hole|plughole|plug hole|sucking hole|suck everything|suck it all in|suck up everything|vacuum them|vacuum him|shop vac|inhale them|inhale him|inhale|inhaling',
      tornado: 'tornados|twisters|cyclones|whirlwinds|hurricanes|typhoons|spins|spun|spinning attack|spin attack|spin to win|spin2win|top spin|tailspin|tail spin|spinning top|spinning around|whirl|whirling|whirly|swirl|swirling|swirly|vortex|tornado of|twister of|cyclone of|hurricane of|water spout|waterspout|fire whirl|fire twister|ice tornado|sand tornado|dust tornado|leaf tornado|petal tornado|sharknado of|cownado|beenado|tornado spin|rasen|rasenshuriken|rasen shuriken|whirlpools|maelstroms|eddy|eddies|drain swirl|toilet flush|flush|flushing|flush them|washing machine spin|spin cycle|blender spin|centrifuge|merry go round|carousel|ferris wheel spin|helicopter spin|fan spin|ceiling fan',
      wave: 'waves|wave of water|tidal waves|tsunamis|surf wave|surge of|flood them|flooding|flooded|floods|flash flood|deluge wave|water wall|wall of water|wall of fire|wall of flames|fire wave|lava wave|lava flood|sand wave|mud wave|snow wave|avalanches|landslides|mudslides|rock wave|slime wave|goo wave|candy wave|chocolate river|chocolate wave|milk wave|soda wave|ball pit wave|tide of|rising tide|high tide|riptide|undertow|stampedes|herd of|horde wave|zombie horde|zombie wave|wave attack|crowd surf|human wave|domino|dominoes|domino effect|rolling wave|rolling boulder|rolling log|log roll|steamroller|steam roller|bowling strike|bowl them over|strike them down bowling|tsunami of|ocean wave|sea wave|surfs up|big wave|kamehameha wave|shockwave of water|hydro cannon wave|hydro pump wave|water pulse',
      summon: 'summoning|summoned|summoner|summons forth|call upon|calls upon|calling|call in|call down|call on|call for|call my|bring forth|bring in|bring my|bring a|brings|send in|send a|send my|sending|sends in|unleashes|unleashing|release the|let loose|set loose|sic|sic em|sic them|go get them|get him|get her|get them|attack him|attack her|attack them boy|i choose you|go buddy|come forth|arise|rise|rise up minions|raise the dead|raise dead|necromancy|necromance|reanimate|resurrect army|minion|henchmen|henchman|lackey|lackeys|goons|goon|sidekick|sidekicks|backup|reinforcements|cavalry|call the cavalry|call backup|squad|my squad|my team|team up|teammates|allies|ally|army of darkness|an army|my army|my pets|my pet|my dog|my cat|my friends|my bros|the boys|the squad|crew|gang|mob|plague of|infestation|infest|legion of|battalion|platoon|troop|troops|fleet|fleet of|militia|cult|cult of|tribe|clan|colony|hive|hive mind|nest|nest of|zerg|zerg rush|rush b|stampede of|parade of|parade|march of|marching|conga line',
      throw: 'throwing|threw|thrown|tossing|tossed|hurling|hurled|chucking|chucked|yeeting|yeeted|yote|yeetus|yeet it|yeet a|yeet the|flinging|flung|pitching|pitched|pitch a|lobbing|lobbed|lob a|launch a|launching a|catapults|catapulted|trebuchet|trebuchets|slingshots|sling|slings|sling shot|toss a|hurl a|chuck a|throw a|throws a|threw a|lob it|fastball|curveball|curve ball|knuckleball|spitball pitch|pitcher throw|quarterback|qb|hail mary|touchdown pass|throw pass|bowling throw|skee ball|skeeball|dart throw|toss up|alley oop|throw it|throw that|throw this|throw my|throw his|throw her|throw some|throw the|throwback|throw down|drop kick a|punt a|kick the|spike the|fling a|bonk with a|bonk them with|hit them with a|hit him with a|hit her with a|smack them with|smack him with|whack them with|whack him with|bop them with|launch my|launch the|fire my|fire the|shoot a|shoot the|shoot my|cannon a|cannon the',
      charge: 'driving|drove|driven|drive a|drive my|drive the|ride a|ride my|ride the|riding a|rode a|crashes|crashing|crashed|crash a|crash my|crash the|smash into|slam into|plow into|plough into|run them over|run him over|run her over|runs over|ran over|road rage|full speed|full throttle|floor it|pedal to the metal|vroom|vroom vroom|beep beep|honk honk|choo choo|drift|drifting|tokyo drift|burnout|wheelie|jump the|ramp|ramp jump|monster jam|demolition derby|bumper cars|kart|karting|race|racing|race them|formula 1|f1|drag race|joyride|joy ride|dive|diving|dives|swoop|swooping|swoops|nose dive|crash landing|crash land|belly flop crash|kamikaze dive|dive bomb attack|cannonball dive|torpedo dive|ram ship|battering ram|ramming speed|surf on|skate into|skateboard into|bike into|sled into|slide into|slide|sliding|slides|baseball slide|power slide|bowl into|roll into|roll over them|rollout|rolling attack|steamroll them|bulldoze them|tank them|choo choo train|train them|run them down',
      transform: 'transforming|transformed|transformation|transformations|morphing|morphed|metamorphosis|shapeshifting|shapeshifter|shape shift|shape shifting|evolving|evolved|evolution|mega evolution|mega evolved|digivolve|digivolving|gigantamax|dynamax|turn into a|turns into a|turned into|i turn into|i become|become a|become the|becoming|transform into a|morph into a|shift into a|change into a|changing into|disguise|disguise as|disguised|costume|dress up as|dressed as|cosplay|cosplay as|wear a|put on a|mask|masks|mask on|put on the mask|henshin|morphin time|super sayin|supersaiyan|ssj|ssj2|ssj3|ssj4|ssjb|super saiyan god|super saiyan blue|super saiyan 2|super saiyan 3|super saiyan 4|ui|mui|mastered ultra instinct|gear 5|gear fifth|gear 4|gear fourth|sage mode|six paths|kyuubi mode|nine tails mode|hollow mask|hollowfication|resurreccion|titan shift|titan transformation|attack titan|colossal titan|werewolf form|wolf form|dragon form|demon form|angel form|god form|beast form|monster form|true form|ultimate form|perfect form|second form|third form|fourth form|phase 2|phase two|second phase|last form|awakened|awakening|awaken|limit break|unleash my true power|true power|hidden power|release my power|unlocked|unlock|unlocked potential|potential unleashed|power transformation|go super saiyan|go ultra instinct|go beast mode|activate|activated|mode on|form change|avatar state|avatar|kaiju form|mech form|robot mode|vehicle mode|car mode|jet mode',
      shield: 'shielding|shielded|shield up|shields up|raise shield|raise shields|put up a shield|energy shield|force shield|magic shield|holy shield|light shield|fire shield|ice shield|water shield|rock shield|stone shield|metal shield|iron shield|wooden shield|riot shield|pot lid shield|trash can lid|trashcan lid|garbage can lid|cookie sheet|baking sheet|tray shield|lunch tray|plate shield|door shield|car door|shields|buckler|kite shield|tower shield|aegis|bulwark shield|guarding|guards|guarded|on guard|en guard|block stance|blocking stance|defensive stance|defense mode|defend mode|turtle|turtle up|turtling|hunker down|crouch|crouch block|brace for impact|hold the line|stand firm|stand my ground|protective|protecting|protected|protector|safety|safety first|safe zone|safezone|barrier spell|magic barrier|energy barrier|light barrier|sound barrier shield|protection spell|ward off|warding|aura shield|ki shield|chakra shield|susanoo|absolute defense|perfect defense|iron defense|iron wall|no damage|no u|parried|parrying|blocked|block him|block her|block them|block the attack|block attack|deflects|deflecting|deflected|deflection|catch it|catch the attack|tank it|tank the hit|tanking|tank up|take the hit|endure|endured|withstand|resist|resistance|immune|immunity|plot armor|plot armour',
      wall: 'walls up|build a wall|build wall|put up a wall|wall up|walled|wall of stone|wall of ice|wall of earth|wall of wood|stone walls|brick walls|ice walls|fire walls|earth wall|rock wall|mud wall|sand wall|wood wall|wooden wall|metal wall|steel wall|iron wall defense|crystal wall|glass wall|light wall|wall of light|force wall|energy wall|forcewall|great wall of china|the great wall|barricade|barricades|barrier wall|blockades|fence|fences|picket fence|chain link fence|gate|gates|drawbridge|moat|trench|trenches|sandbag|sandbags|sandbag wall|cover behind|take cover|find cover|behind cover|hide behind a|hide behind the|duck behind|duck and cover|get behind|stand behind|fortify|fortified|fortification|fortifications|stronghold|citadel|bastion|tower defense|turret|turrets|build|building up|build mode|builder|90s|ninety|box up|cardboard fort|couch fort|blanket fort wall|lego wall|snow wall|snow fort|snowfort|ice fort|block wall|mountain wall|cliff wall|tree wall|hedge wall|bush wall',
      dome: 'domes|bubble dome|force dome|energy dome|magic dome|light dome|ice dome|stone dome|earth dome|glass dome|crystal dome|water dome|wind dome|sand dome|dark dome|shadow dome|cocoon shield|cocooned|shell up|turtle shell|hide in shell|go in my shell|hamster wheel|giant bubble|bubble up|bubble around me|safe bubble|protective bubble|force bubble|igloo dome|tent|tent dome|umbrella dome|blanket|blanket over me|under the blanket|under the covers|hide under|hide under the bed|under the table|bunker down|bomb shelter|panic button|safe house|safehouse|treehouse fort|cardboard box hide|box hide|hide in a box|hide in box|barrel|hide in a barrel|trash can hide|hide in the trash|locker hide|closet|hide in the closet|dumpster hide|cone of silence|snowglobe|terrarium|fishbowl|fish bowl|aquarium bubble|egg shell|eggshell|hard shell|clamshell|clam shell|cocoon myself',
      armor: 'armored|armoured|armors|armours|full armor|suit of armor|plate mail|chainmail armor|knight armor|power suit|battle suit|battlesuit|exosuit|mech armor|iron suit|iron armor|steel armor|diamond armor|gold armor|dragon armor|dragon scale|dragonscale|scale armor|bone armor|rock armor|stone armor|earth armor|ice armor|crystal armor|thorn armor|bark skin|barkskin|steel body|iron body|metal skin|metal body|rubber body|rubber skin|thick skin|tough skin|hard skin|hardened|hardening|harden up|haki|armament haki|busoshoku|tekkai|iron mass|stoneskin|stone skin spell|toughness|tougher|toughest|sturdy|durable|indestructible|unkillable|unbreakable armor|bulletproof|bullet proof|fireproof|fire proof|waterproof|shockproof|shatterproof|tank mode|tanky|beefy armor|chunky armor|juggernaut|helmet on|hard hat|bike helmet|football helmet|shoulder pads|knee pads|elbow pads|kneepads|padding|bubble wrap armor|pillow armor|mattress|cardboard armor|tin foil armor|pots and pans armor|god mode on|godmode|invincibility|invincible star|star power armor|cant touch this|can not be hurt|cannot be hurt|no damage mode|immortality|deathless|undying',
      reflect: 'reflecting|reflected|reflection|reflector|reflectors|mirror shield|mirror coat|mirror force|magic mirror|mirrored|mirror image|bounce off|bounces off|bouncy|bouncy shield|rubber shield|rubber wall|trampoline|send it right back|right back at you|right back at ya|back at you|back atcha|no you|nou|no u card|reverse uno|uno card|reverse reverse|uno reverse card|uno reversed|reversal|reversed|counterspell|counter spell|counter shield|countered|countering|counter punch|counter strike|counterstrike|counter hit|riposte|parry and counter|perfect parry|perfect block|deflector|deflector shield|ricochets|ricocheting|return fire|return it|return the attack|return to sender|send back|sent back|throw it back|bat it back|hit it back|home run it back|tennis it back|volley back|spike it back|boomerang back|karma|instant karma|what goes around|i know you are but what am i|im rubber youre glue|rubber and glue|im rubber|your attack|uno|plus 4|draw 4|skip|skip card|skip turn|ratio|ratioed|ratio them|get ratioed|mirror match',
      dodge: 'dodging|dodged|dodgy|evading|evaded|evasion|evasive|evasive maneuver|evasive action|ducking|ducked|ducks|duck down|jumping|jumped|leaping|leaped|leapt|hop|hops|hopping|hopped|skip away|bunny hop|bhop|double jump|triple jump|wall jump|rocket jump|parkour|free run|freerun|vault|vaulting|rolling|rolled|roll away|combat roll|dodge roll|barrel roll dodge|do a barrel roll|backflips|back flip|front flip|frontflip|cartwheel|cartwheels|somersault|somersaults|spin dodge|sidestepping|side stepping|step aside|step back|backstep|back step|back off|back away|run|running|ran|runs|run away fast|run for it|sprint|sprinting|sprints|flee|fleeing|fled|retreat|retreating|escape plan|escaping|escaped|get away|getaway|bail|skedaddle|scram|vamoose|outta here|im out|peace out|nope out|yeet myself|yeet away|zoom|zoomies|zoom zoom|dash away|dash dodge|air dash|airdash|sonic dash|speed dodge|matrix|matrix bend|lean back|limbo|slide under|slide away|crouch dodge|crawl|crawling|tiptoe|sneak|sneaking|sneak away|stealth|stealthy|hide and seek|hiding|hid|camouflage|camo|blend in|chameleon|play dead|playing dead|fake death|faint dodge|fly away now|take off|takeoff|lift off|liftoff|jetpack|jet pack|rocket boots|glider|hang glider|paraglide|wings|grow wings|spread my wings|fly high|go up|climb|climbing|climb up|jump over|leap over|hurdle|pole vault|trampoline jump|bounce away|spring away|cannonball away|swim away|dive away|dig|dig down|dig underground|burrow|burrowing|tunnel|tunnel away|go underground|hide underground|hide in the ground|dodge this|miss me|cant hit me|cant catch me|too slow|you missed|missed me|not even close',
      teleport: 'teleporting|teleported|teleportation|tp|tp behind|tp away|tele|blinks|blinking|blink strike|flash step|flashstep|shunpo|sonido|instant step|shadow walk|shadow travel|shadow jump|shadowstep|portal away|portal behind|warp away|warp behind|warping|warped|warp drive|hyperspace|hyper space|jump to hyperspace|lightspeed|light speed|ludicrous speed|beam me|beam up|beam out|energize|disappearing|disappeared|disappears|vanishing|vanished|vanishes|poof away|poof gone|gone|now you see me|now you dont|abracadabra|presto|hocus pocus|magic trick|disappearing act|houdini|escape artist|invisible man|invisibility cloak|invisibility potion|cloak|cloaking|cloaked|cloaking device|stealth mode|ghost mode|go ghost|ghosting|phase shift|phasing|phased|phase walk|intangibility|untouchable|noclip|no clip|clip through|walk through walls|through the wall|astral form|out of body|spirit form|smoke form|turn to smoke|mist form|turn to mist|become mist|bat form|swarm of bats teleport|flicker|shimmer away|fade|fade away|fading|fade out|nothing personnel kid|behind you|behind them|behind him|behind her|omae wa mou|omae wa mou shindeiru|you are already dead|nani|instant transmission teleport|kamui|flying raijin|hiraishin|apparition|disapparate|floo|floo powder|ender pearl|blink dagger',
      absorb: 'absorbing|absorbed|absorbtion|absorption|absorber|eat the beam|eat it all|swallow it|swallow the attack|gulp|gulps|gulping|drink it|drink up|slurp up|soak it up|soaking|sponge it|sponge up|siphon it|siphon attack|vacuum it|suck it up|suck up|inhale the attack|devour it|consume it|eat that|nom that|om nom|absorb the attack|absorb it|take its power|steal the power|steal its power|copy ability|copy power|copycat|mimic|mimicry|sharingan|copy ninja|power steal|power absorb|energy absorb|energy drain shield|mana shield|mana burn|cancel out|cancels|canceled|cancelled|nullified|nullifies|negated|negates|dispelled|dispels|counterspell absorb|antimagic|anti magic|magic cancel|null magic|neutralize|neutralized|negate it|delete it|deleted|erase it|erased|undo it|ctrl z it|uncreate|unmake it|void it|voided|black hole shield|portal shield|redirect|redirected|redirection|reroute|stop it|stopped|catch and eat|catch and absorb',
      decoy: 'decoys|clones|cloning|cloned|clone jutsu|kage bunshin|shadow clone jutsu|multi shadow clone|multiple shadow clones|mirror images|mirror clone|afterimage|after image|after images|afterimages|copy of me|copies of me|fake me|fake out|fakeout|feint|feinting|fake|faked|bait|baited|bait and switch|switcheroo|switch places|swap places|body swap|substitution jutsu|replacement|stand in|stunt double|body doubles|cardboard cutout|cutout|scarecrow decoy|dummy|dummies|crash test dummy|training dummy|mannequin|inflatable|inflatable me|wax figure|statue of me|hologram me|holograms|holographic clone|projection|projections|illusions|illusionary|mirage clone|smoke and mirrors|sleight of hand|distraction|distracting|distracted|look over there|look behind you|whats that|hey look|over there|made you look|shiny object|squirrel distraction',
      heal: 'heals|healed|healer|healing spell|heal spell|heal up|healing light|healing potion|cure all|cures|cured|curing|remedy|remedies|medicine bottle|pills|pill|vitamins|vitamin|supplement|cough drop|cough syrup|antidote|anti venom|antivenom|elixirs|tonic|ointment|lotion|aloe|aloe vera|ice pack|heating pad|cast|crutches|splint|stitches|surgery|operation|nurse|medic|paramedic|ambulance heal|er|emergency room|clinic|healthcare|band aids|bandages|gauze|plaster|bandaid|med pack|medpack|med kit|health pack heal|health kit|first aid kit|stimpack|stim|health potion heal|hp potion|red potion|regen potion|life potion|rejuvenate|rejuvenation|refresh|refreshing|refreshed|recharge|recharging|recharged|reload|reloading|recuperate|recuperation|replenish|replenished|restore health|restoring|restored|recovering|recovered|recovery|bounce back health|get better|feel better|feeling better|get well|get well soon|second wind|catch my breath|breathe in|deep breath|breather|take a break|break time|chill out|chill|chilling out|relax|relaxing|relaxation|calm|calm down|zen|inner peace|yoga|spa|spa day|massage|hot bath|bubble bath heal|shower heal|sleep heal|power nap|nap|napping|take a nap|sleep it off|good sleep|bed rest|healthy snack|eat food|eating|ate food|feast|feasting|meal|lunch|dinner|breakfast|brunch|munch on|chow down|eat my|eat some|eat an|drink some|drink my|drink water|hydrate|hydration|juice|smoothie heal|soup|chicken soup|chicken noodle soup|grandma soup|moms cooking|cookies and milk|milk and cookies|milk|warm milk|hot cocoa|hot chocolate|tea|herbal tea|honey tea|apple a day|an apple a day|golden apple|enchanted golden apple|god apple|regenerative|healing factor|heal factor|wolverine healing|regenerates|regenerating|regenerated|undo damage|reset hp|full hp|full health|max hp|hp up|health up|life up|extra life|1up|one up|respawn me|revive me|revival|resurrection|resurrect|come back to life|back to life|phoenix feather|phoenix tears|phoenix rebirth|rebirth|reborn|second life|heal pulse|heal beam|healing beam|heal ray|healing rain|healing aura|holy water|blessed water|prayer|pray|praying|blessing heal|life magic|life force heal|chakra heal|ki heal|mana heal|lifesaver|life saver|save my life|patch me up|fix me|fix myself|repair|repairs|repair myself|self repair|duct tape fix|maintenance|tune up|oil change|recharge battery|plug in|charge my phone|phone charger',
      powerup: 'powering up|powered up|power ups|powerups|charge|charging up|charged up|charge my|charge ki|charge chakra|gather energy|gather power|channel energy|channeling|channel|focusing|focused|concentrate|concentration|meditation|meditating|breathe deeply|zen mode|enraged|raging|rage mode|rage quit|rage on|furious mode|berserker mode|berserker rage|bloodrage|battle rage|war mode|war paint|warpaint|psych up|psyched|pumped|pumped up|hyped|hyped up|hype mode|lets go|lets gooo|let him cook|let me cook|im cooking|cooking mode|lock in|locked in|locking in|tryhard|try hard|sweat|sweaty|sweatmode|sweat mode|grind|grinding|grindset|sigma grindset|sigma mode|alpha mode|beast mode on|god mode activate|turbo mode|turbo boost|nitro boost|boost up|boosted|boosting|buffed|buffing|stat boost|stats up|level up power|leveled up|leveling up|lvl up|xp|exp|experience|max level|level 100|level 1000|prestige|rank up|ranked up|promotion|promoted|upgrade me|upgraded|upgrades|enhance|enhanced|enhancement|augment|augmented|empower|empowered|empowerment|strengthen|strengthened|supercharge|supercharged|overcharge|overcharged|overclock|overclocked|overload|overloaded|maximum overdrive|full charge|fully charged|charged and ready|ready|getting ready|prepare|preparing|prep|pregame|warmup|warming up|stretching|lift weights|lifting|weightlifting|bench press|deadlift|pushups|push ups|situps|sit ups|crunches|squats|cardio|exercise|exercising|train|trained|trains|training arc|training montage|montage|eye of the tiger|protein|protein shake|protein powder|creatine|energy drink|coffee|espresso|caffeine|sugar rush power|candy power|spinach power|mushroom power|super mushroom|power star|invincibility star|super star power|fire flower|power pellet|power orb up|power crystal|power gem|infinity stone|power stone|chaos emeralds|dragon balls|make a wish|wish for power|genie wish|rabbits foot|four leaf clover luck|lucky charm|good luck|blessed luck|crit|crits|critical|critical hit|crit chance|double damage|triple damage|damage boost|attack up|atk up|sharpen|sharpen my sword|whetstone|swords dance|bulk up|nasty plot|dragon dance|calm mind|work up|growth|howl buff|battle cry buff|rally|rallying cry|inspire|inspired|inspiration|motivation|motivated|confidence|confident|believe|believe in myself|i believe|courage|brave|bravery|heroic|hero mode|main character|main character energy|plot armor power|protagonist|protagonist energy|anime power|friendship power|power of friendship|the power of friendship|love power up|determination|determined|willpower|will power|never give up|refuse to lose|second phase power|second wind power',
      grow: 'growing|grew|grown|grows|growth spurt|get big|get huge|get giant|get large|get tall|get taller|taller|tallest|gigantify|gigantification|biggify|embiggen|embiggened|enlarged|enlarging|enlargement|expand|expanding|expanded|inflate|inflated|inflating|balloon up|puff up|pufferfish mode|swell|swelling|super sized|supersize me|mega mushroom|giant mushroom|growth potion|grow potion|eat me|drink me|alice|alice in wonderland|titanize|colossal|colossal form|giant form up|kaiju size|godzilla size|skyscraper size|mountain size|size up|sized up|growth ray me|big mode|huge mode|large mode|xxl mode|bigger me|biggest me|giant me|become giant|become huge|become big|turn giant|turn huge|go giant|go big|go big or go home|tall boy|big boy|big boi|absolute unit|chonk mode|thicc mode',
    },
    effects: {
      burn: 'burns|burned|burnt|scorched|scorching them|roasted|roasting them|cooked|cooking them|toasted|grilled|fried|deep fried|well done|crispy|charred them|blackened|ignited|ignites|set ablaze|ablaze|aflame|on fire them|light them up|light him up|lit them|torched|incinerated|flambe them|sunburn|sunburned|fever|hot potato burn|spice|spicy burn|too spicy',
      freeze: 'froze|freezes them|frozen solid them|frosted them|frostbitten them|iced|icing them|chilled them|cold feet|brain freeze|freeze ray them|frozen stiff|popsicle them|turn to ice|turned to ice|ice sculpture|ice statue|cryo freeze|cryofreeze|cryosleep|deep freeze|flash freeze|flash frozen|freezer burn|snow them in|snowed in',
      stun: 'stuns|knocked out|knock them out|knock him out|knock her out|knocked silly|ko them|kod|k o|knocked down|knockdown|knock down|dizzied|seeing stars|see stars|birdies|tweety birds|stunlock|stun lock|stagger|staggered|staggering|stumble|stumbling|flinch|flinched|freeze in place|frozen in place|cant move|immobilize|immobilized|paralyze them|paralyzing|paralysis them|petrified them|turned to stone|stone gaze|medusa gaze|concuss|concussion|bonked them|dazed them|daze them|disorient|disoriented|electrocuted|shocked them|zapped|tased|tazed|tazer|taser them|sleep them|asleep|fall asleep|falls asleep|knocked asleep them|sleeping|unconscious|out cold|lights out|night night|goodnight them|timeout them|frozen screen|stunned them|deer in headlights|headlights|flabbergasted|gobsmacked|shook them|shooketh|mind blown|speechless|frozen with fear',
      poison: 'poisons|poisoning|toxify|intoxicate|venomize|envenom|infecting|contaminate|contaminated|contamination|pollute|polluted|pollution|taint|tainted|sicken them|make them sick|make him sick|make her sick|food poisoning|bad sushi|expired food|rotten egg|rotten eggs|spoil|spoiled them|stink them|stunk|stinks|stinky them|smell|smells|smelly them|reeks|nauseous|nausea|queasy|tummy ache|stomach ache|bellyache|diarrhea|the runs|toilet emergency|food fight poison|cootie|cooties them|zombie bite|zombie virus|infection them|plague them|outbreak|epidemic|pandemic|contagious|virus them|germ them|mold them|rot|rotting|decay|decaying|decompose|wither|withering|withered|blight|blighted|toxic them|radiation sickness|venom them',
      pull: 'pulled|pulling|pull them|pull him|pull her|pull in|pull close|pull toward|tug|tugs|tugging|tug of war|yank them in|yanks|yanked|drag them|dragging|dragged|reel|reeling|reeled|hook them|hooked|get over here|come here|come over here|over here|lure|lures|lured|luring|attract|attracts|attracted|attraction pull|magnetize them|suck them|sucked in|sucking|slurp them|slurp|inhaled|grapple them|lasso pull|harpoon them|fishing|fish them|fishing rod|fishing pole|cast a line|catch them',
      push: 'pushed|pushing|push them|push him|push her|push back|pushback|knock off|knocked off|knock them off|knock him off|knock her off|knock them back|knocked back|knocked away|blow them away|blown away|blasted away|send them flying|sent flying|launched away|launch them away|fling them|flung away|shoved|shoving|shove them|thrust them|repel them|repelled|repels|bounced|bouncing them|bounce them|bounce off them|out of the ring|ring out them|out of bounds|off the map|off the stage|off the platform|off the cliff|over the edge|off a cliff|into the sky|to the moon|into orbit|into space|to mars|to the next floor|across the room|homerun them|home run them|hit a homer|sent packing|evict|evicted|eject|ejected|ejector|ejector seat|catapult them|knockback them|kb|smash attack|smash them away|team rocket|blasting off again|blast off|blasting off|yeet into the sun|into the sun|out the window|defenestrate|defenestration',
      lift: 'lifted|lifting them|lifts|lift off them|up up and away|float away|floats|floated|levitated|levitates|levitating them|hover them up|in the air|air juggle|juggled|juggling|launch up them|launched up|sent up|sky high them|uppercut them up|toss up them|pop up them|popped up|bounce up|trampoline them|balloon them|helium|helium balloon|float like a balloon|zero g them|weightless them|anti gravity them|rocket them up|send them to space|send to the moon|beam them up|abduct|abducted|abduction|ufo abduction|tornado lift|whirlwind lift|lifted off|airborne them|up in the air',
      slow: 'slows|slowed|slowing|slow down|slowdown|slowed down|sluggish them|sloth|slothful|lethargic|lethargy|drowsy them|tired them|tire them|exhausted|exhaust|exhausting|fatigue|fatigued|sleepy time|molasses|treacle|syrup trap|honey trap them|stuck in the mud|stuck in mud|bogged down|bog down|mired|quagmire|tar them|tarred|sap|sapped|snail pace|turtle speed|in slow motion|slow mo them|cripple speed|hamstring|hobble|hobbled|ankle weights|heavy boots|lead boots|chains on|ball and chain|shackle|shackled|shackles|handcuffed|cuffed|cuff them|sticky floor|glue floor|superglue|super glue|crazy glue|stuck|stick them|sticking|clingy|cling|velcro|tape trap|tangled up|entangled|ensnared|ensnare|snared|webbed|webbed up|cobwebbed|lag them|laggy them|lag spike them|buffering them|freeze frame them',
      blind: 'blinds|blinding them|blinded them|blindfold|blindfolded|blinding flash|flash them|flashing|flashed|flashlight in eyes|flashlight them|camera flash|paparazzi|selfie flash|bright light in eyes|sun in eyes|sun in their eyes|shine in their eyes|dazzle them|dazzled|glare them|glare in eyes|sand in their eyes|pocket sand them|dirt in eyes|mud in eyes|pie in the face|pie to the face|cream in face|ink in eyes|ink them|inked|squid ink them|smoke them|smoked them|fog them|fogged|fogged up|mist them|cloud their vision|blurry|blurred|blur|blur vision|cant see anything|cannot see|eyes closed|close their eyes|poke eyes|eye poke them|eyepatch|darkness falls|lights off|turn off the lights|power outage|blackout them|eclipse them|cover their eyes|hide the sun|bag over head|paper bag|sock over head|hat over eyes|onion tears|cut onions|tears|crying|cry|teary|watery eyes|jumpscare|jump scare|flashbangs|stun grenade flash|sunglasses off|glitter in eyes|glitter them',
      shrink: 'shrinking|shrunken|shrinks them|shrink them down|shrink him|shrink her|smaller|make smaller|make them tiny|make him tiny|make her tiny|tiny size|mini size|mini me|pocket size|pocket sized|bug sized|bug size|mouse sized|ant man|antman|minimize|minimized|miniaturize|miniaturized|downsize|downsized|compress size|squish small|honey i shrunk|shrink potion|shrinking potion|shrink spell|reduce|reduced|reducio|half size|tiny them|teeny them|baby them|babyfied|babify|turn into a baby|turn them into a baby',
      confuse: 'confuses|confusing them|confused them|bamboozle|bamboozled|hoodwink|hoodwinked|befuddle|befuddled|baffle|baffled|bewilder|bewildered|perplex|perplexed|puzzled|puzzle them|mind games them|trick them|tricked|tricks|trickery|trickster|prank them|pranked|pranking|practical joke|joke|jokes|joking|pun|puns|dad joke|dad jokes|knock knock|knock knock joke|tell a joke|make them laugh|laughing|laughter|lol them|giggle|giggles|giggling|chuckle|tickle torture|tickle them silly|silly them|goofy them|clowning|clowned|clown them|clown around|funny face|make a funny face|silly face|stick tongue out|blep|derp face|troll face|trollface|trolled|trolls|bait them|rage bait|ragebait|rickrolled|rick roll|rickroll them|never gonna give you up|meme them|memed|cringe|cringey|cringy|so cringe|awkward|awkward silence|embarrassed|embarrassing|humiliate|humiliated|roast them|roasted them|insult|insults|insulting|trash talk|trash talking|smack talk|taunt|taunts|taunting|emote|emotes|emoting|griddy|hit the griddy|floss|flossing|dab|dabbing|default dance|orange justice|macarena|moonwalk|breakdance|break dance|the worm|robot dance|chicken dance|silly dance|dance off|dance battle|dance party|rave|party|party time|disco ball dance|conga|limbo dance|spin them around|spin them|dizzy them|dizziness|vertigo|woozy|wobbly|wobble|loopy|scramble|scrambled|scrambled brain|brain freeze confuse|mind scramble|mind melt them|hypnotize him|hypnotize her|hypnotized them|spiral|spiral eyes|swirly eyes|mind control them|brainwashed|scare them|scared|scary them|spooky them|spook them|boo them|frighten|frightened|terrify them|terrified|petrify fear|horror them|nightmare them|nightmare fuel|creepy pasta|creepypasta|sus them|sussy them|gaslit|gaslighting|fake news|lie|lies|lying|liar|fib|fibs|bluff|bluffing|psyche out|psych out|mess with them|mess with his head|mess with her head|mind trip|charm them confused|sweet talk|rizz them|rizzed|rizzing|rizzed up|flirt with them|wink at them|blow kiss|kiss them|kissed|kissing|hug attack|love bomb|lovebomb|heart attack love|crush on them|distract them|distracting them',
      drain: 'drains|drained|draining|drain life|drain them|life drain them|lifedrain|leech life|leeching|leeched|parasite|parasitic|vampire drain|vampiric touch|blood drain|suck blood|bloodsucker|bloodsucking|sucks blood|drink blood|vampire them|steal life|steal hp|steal energy|steal mana|steal power|steal his|steal her|stealing|stole their|absorb them|absorb his|absorb her|absorb life|soul suck|soul drain|soul harvest|take their soul|eat their soul|consume their soul|siphon life|siphoning|energy drain|mana drain|power drain|tax them|fanum tax|fanum taxed|food tax|tax|taxes|taxed|robbery|rob|rob them|robbed|steal their lunch|lunch money|take their lunch money|pickpocket|pick pocket|swipe their|yoink|yoinked|mine now|its mine|finders keepers|loot them|looted|plunder|pillage',
      weaken: 'weakens|weakened|weakening|weakness them|make them weak|make him weak|make her weak|feeble|frail|fragile|brittle|soften|softened|soften them|tenderize|tenderized|armor shred|armor shredder|shred armor|break their armor|break their shield|shield break|shieldbreak|guard break|guard crush|crack their armor|pierce armor|armor piercing|ap rounds|expose|exposed|vulnerable|vulnerability|weak spot|weak point|critical weakness|achilles heel|kryptonite|their weakness|corrode armor|rusted|rusty|rusting|degrade|degraded|deteriorate|crumble|crumbled|crumbling|disintegrate|disintegrated|erode|eroded|nerfed|nerfing|debuffed|debuffing|demoralize|demoralized|discourage|discouraged|sap strength|sap their strength|drain strength|lower defense|lower attack|defense down|atk down|attack down|def down|minus|reduced stats|stat drop|tired out|wear down|worn down|wear them down|battered|beaten down|curse of weakness|hex of weakness|withering curse|old age them|age them|aged|make them old|wrinkly|grandpa them|elderly',
    },
    intensity: {
      super: 'supa|soooper|sooper|super duper|superduper|mega ultra|ultra mega|very very|really really|so|soo|sooo|soooo|too|extremely|incredibly|insanely|ridiculously|absurdly|unbelievably|seriously|totally|completely|absolutely|utterly|mega powerful|super powerful|ultra powerful|hyper powerful|powerfull|strongest ever|stronger than ever|strongest attack|most powerful|more powerful|very powerful|super strong|ultra strong|really strong|so strong|crazy strong|super big attack|maximum power|max power|full blast|full force|all my power|all of my power|everything i have|everything ive got|all i got|with all my might|with all my strength|full strength|100 percent|100%|1000 percent|ultimate attack|ultimate move|ultimate technique|final attack|final move|finishing move|finisher|special move|special attack|secret move|secret technique|forbidden move|hidden technique|signature move|super move|super attack|mega attack|hyper attack|super combo|critical strike|crit strike|true damage|bonus damage|extra damage|heavy|heavy hit|hard|hardest|harder|super hard|really hard|so hard|massively|hugely|majorly|legit|legitimately|fr|for real|no cap|on god|bussin|bussin bussin|goated|elite|pro|pro level|expert|master|mastery|grandmaster|champion|champ|epic level|legendary move|mythic move|rare|ultra rare|shiny|shiny version|golden version|limited edition|deluxe|premium|platinum|diamond tier|s tier|s rank|ss rank|sss rank|a rank|rank s|top tier|high tier|tier 1|level 99|lvl 99|max lvl|sigma|sigma male|alpha male|chad|gigachad|giga chad|based|cracked|cracked out|crazy good|insanely good|op attack|broken|broken op|overpowered move|too op|mogging|mog|mogged|aura plus|plus aura|infinite aura|1000 aura|aura points|w|big w|dub|clutch|clutched|dramatic|epic music|anime|anime style|anime attack|kawaii power|kaiju power|titan power|savage mode|feral power|wild power|unhinged power|demonic power|angelic power|holy power|cosmic power|divine strength|heavenly power|hellish|hellish power|rage power|fury power|vengeance|revenge|payback|retribution|wrath|wrathful|furious anger|ballistic|nuclear level|atomic level|turbo charged|turbocharged|hyper speed power|supersonic power|max level power|level max|lvl max|god level|god tier attack|gods|angry|angrier|anger|mad|madder|furious|enraged',
      god: 'godly power|god powers|god power|power of god|power of the gods|almighty power|omnipotence|omniscient|all mighty|infinite power|infinite damage|unlimited power|limitless power|endless damage|max damage|maximum damage|9999|99999|999999|9999999|99999999|999999999|one billion|a billion|a trillion|a gazillion|gazillion|bajillion|kajillion|googol|googolplex|infinity plus one|infinity times infinity|infinity and beyond|to infinity|instakill|insta kill|insta win|instant win|instant death|one punch kill|one shot kill|one tap|onetap|1 shot|1 hit|1 hit ko|ohko|kills instantly|instantly kill|instantly win|win instantly|win the game|win game|game end|end game|endgame|the end of everything|end of the world|end of days|doomsday|judgment day|judgement day|world destroyer|world destruction|planet destroyer|universe destroyer|galaxy destroyer|multiverse|multiverse destroyer|omniverse|delete the universe|erase the universe|erase everything|delete everything|delete him|delete her|delete them|erase him|erase her|erase them|erase from existence|wipe out|wipe them out|wipe out everything|kill all|kill everyone|kill them all|destroy all|destroy them all|destroy everyone|everything dies|you die|they die|he dies|she dies|death|i win the game|i am god|im god|i am the strongest|im the strongest|strongest in the world|strongest in history|strongest of all time|honored one|throughout heaven and earth|nah id win|nah i would win|i would win|i always win|cant lose|can not lose|cannot lose|unloseable|undefeated|unbeaten|perfect|flawless|flawless victory|fatality god|brutality|ultra kill|ultrakill|mega kill|monster kill|godlike kill|killing spree|rampage god|team wipe|hacks|hacker god|admin|admin powers|admin abuse|developer|dev mode|dev powers|creative mode|op mode|sudo|sudo kill|kill command|console command|cheat mode|cheats on|god cheat|aimbot win|game breaking|break the game|crash the game|bug exploit|glitch win|exploit win|press alt f4|uninstall',
    },
    sizes: {
      tiny: 'tinier|tiniest|smaller one|smallest|petite|wee|wee little|lil|lil bit|little bitty|itty|bitty|teensy|teensy weensy|teeny tiny|teeny weeny|minuscule|microscopic|nano|atomic size|ant sized one|bite sized|bite size|fun size|travel size|half pint|shrimpy|runt|runty|pipsqueak|baby sized|kid sized|toy sized|toy|mini one|minnie|dinky|cute little|smol bean|weak little|pathetic|feeble one',
      big: 'bigger one|biggish|larger|big ol|big old|big fat|fat one|fatty|thick|thicc one|beefy one|beefcake|hefty|bulky|burly|brawny|hulking|chunky boy|chonker|large one|oversized|oversize|extra large|xlarge|plus size|tall|tall one|long|longer|wide|wider|broad|king size|king sized|queen size|family size|family sized|double size|twice as big|super sized|big boy size|big chungus size|chungus',
      giant: 'giants size|gigantor|gargantuan|behemoth|monstrous|mountainous|astronomical size|kaiju sized|kaiju size|godzilla sized|titan sized|titanic size|whale sized|house sized|bus sized|truck sized|car sized|skyscraper sized|tower sized|giga size|mega sized|mega size|ultra sized|hyper sized|super giant|supergiant|ginormous size|jumbo sized|whopper|whopping|tremendous|stupendous|honking|big honking|absolute unit size|unit size|massive one|enormous one|colossal one',
      planet: 'planet sized one|moon sized|sun sized|star sized|galaxy size|universe size|bigger than the universe|bigger than the world|bigger than earth|bigger than the sun|bigger than the moon|size of a planet|size of the moon|size of the sun|size of a mountain|size of a city|size of the earth|size of texas|country sized|continent sized|state sized|infinitely big|infinitely large|infinite sized|endless size|biggest in the world|biggest of all|largest ever|world record size|record breaking size',
    },
    counts: {
      two: 'dual wield|dual wielding|double up|doubled|twice|two of them|a pair of|pair of|couple of|a couple|second one|both|twin set|double trouble|2x|x2|times two|two hands|both arms|both fists|both feet|left and right|one two combo',
      three: 'trio of|three of them|thrice|three times|3x|x3|times three|triplets|triple threat|triple shot|tri|tri shot|triad|hat trick|third',
      few: 'a few|few of|some of|handful|a handful|handful of|bundle|bundle of|batch|batch of|pack|pack of|set of|group of|cluster|cluster of|clump|bunch of them|lot of|a lot|a lot of|alot|alot of|plenty|plenty of|numerous|various|assorted|four of|five of|six of|seven of|eight of|nine of|ten of|ten|dozens|dozen of|loads|loads of|heaps|heaps of|piles|piles of|pile of|stack|stack of|stacks|stacks of|team of|crew of|party of|gang of|squad of|mob of|band of|bevy|brood|litter|litter of|flurry of things|spray of|volley of|salvo|salvo of|wave of them|round of|series of|string of|chain of|line of|row of|rows of|pack of|gang of|crew of|squad of|team of',
      swarm: 'swarms|swarming|hordes|legions|armies|millions of|billions of|trillions of|thousands of|hundreds of|zillions|zillions of|gazillions of|bajillions of|a million|a thousand|a hundred|a zillion|infinite amount|infinite amount of|unlimited amount|endless supply|endless amount|never ending|countless amount|innumerable|myriad|multitude|multitudes|horde of them|ocean of them|sea of them|sky full of|room full of|bucket of|buckets of|truckload|truck load|truckloads|boatload|boat load|shipload|planeload|ton of|tonnes of|metric ton|a metric ton|metric ton of|mountain of|mountains of|avalanche of them|torrent of them|flood of|deluge of|downpour of|blizzard of|storm of them|tsunami of them|barrage|barrages|volleys|bullet storm of|rain of them|cloud of|cloud of them|wall of them|everyone everywhere|all of them|all the|every single|every|each|whole army|entire army|full army|the whole|an entire|endless wave|infinite wave|clone army|army of clones|mass produced|mass production|copy paste army|overflow|overflowing|stampede count|horde mode|zombie apocalypse|army of|horde of|swarm of|legion of|horde|flock of|herd of|school of|colony of|hive of|nest of|infestation of|plague of',
    },
    speeds: {
      fast: 'faster|fastest|quicker|quickest|super fast|super quick|ultra fast|hyper fast|mega fast|very fast|really fast|so fast|too fast|blazing fast|blazingly fast|lightning quick|light speed fast|speed of light|speed of sound|mach|mach 1|mach 5|mach 10|mach 20|hypersonic|speedy gonzales|speedster|speed demon|speedrun fast|speed|speeds|speedy quick|zippy|zip|zipping|zoomed|vroom fast|nyoom|nyoooom|gotta go fast|go fast|sanic|sanic speed|in a flash|flash speed|like a flash|blink of an eye|in a blink|in an instant|immediately|right away|asap|quick as|quickfire|quick fire|rapid fire|rapidfire|machine gun speed|split second|nanosecond|microsecond|millisecond|0 seconds|zero seconds|no time|real quick|quick draw fast|fast as lightning|fast as heck|blitz speed|surprise attack|ambush|ambushed|jump scare attack|out of nowhere|from nowhere|suddenly|all of a sudden|unexpected|unexpectedly|sneakily|stealth attack|sneaky attack|backstab fast|first strike|preemptive|quick attack|quick strike|extreme speed|accelerate|acceleration|accelerated|rush speed|haste|hasty|hastened|nimble|agile|agility|swiftly|swiftness|fleet footed|fleet|brisk|briskly|expedite|express|express delivery|overnight shipping|prime delivery',
      slow: 'slower|slowest|super slow|very slow|really slow|so slow|snail speed|slug|sluggish speed|turtle|tortoise speed|sloth speed|glacial|glacially|leisurely|lazy river|lazily|take my time|taking my time|eventually|someday|one day|later|tomorrow speed|patient|patiently|carefully|careful|cautious|cautiously|steady|steadily|calmly|gradual|gradually|creeping|creep up|crawl speed|inch|inching|plod|plodding|lumbering|lumber|waddle|waddling|meander|mosey|dawdle|dragging feet|slow poke|slowpoke|grandma speed|dial up|dialup|buffering speed|loading forever|slow motion speed|in slow motion attack|delayed|delay|time delay|delayed blast|wait for it|waiting|charged slowly|long charge|big wind up|wind up|windup',
    },
    origins: {
      sky: 'from the heavens above|from up high|from high above|from the stratosphere|from outer space|from the moon|from the sun|from the stars|from a plane|from a helicopter|from the ceiling|from the roof|out of nowhere above|airdropped|dropped from|raining from|falling from the sky|from on high|skyward|aerial|air strike from|orbital drop|from the upper floor|from the top|from the top floor|from above the tower|on his head|on her head|on their head|on their heads|on top of him|on top of her|on top of them|onto him|onto her|onto them|on him|on her|land on|lands on|landing on|squash from above|from the attic|downward|down from|top down|overhead strike|head',
      ground: 'from the depths|from the deep|from the sewer|from the sewers|from underground|from beneath the earth|from the dirt|from the mud|from the lava|from the basement|from the floor below|from the lower floor|out of the floor|through the floor|up through|up from|rising from|burst from the ground|bursting from the ground|erupt from|erupting from|pop out of the ground|underneath|beneath them|below him|below her|under him|under her|under his feet|under her feet|under their feet|at their feet|at his feet|feet|from his feet|ground level|subterranean|underworld up|from hell|from the abyss|from the grave|from the graves|from the crypt|from the cave|cavern|out of the sea|out of the ocean|from the ocean|from the water|from the lake|from the pool|from the toilet|out of the toilet|from the sink|from the drain|from the pipes',
      behind: 'from behind him|from behind her|from behind them|behind his back|behind her back|behind their back|backside|back attack|rear attack|from the rear|attack from behind|sneak up|sneak up on|creep up on|blind side|blindside|blindsided|ambush from behind|stab in the back|backstabber|over the shoulder|look behind you attack|from the shadows|out of the shadows|from the dark|from the darkness|from nowhere behind',
      around: 'all around them|all around him|all around her|on all sides|every side|every direction|all directions|in every direction|360 degrees|360|surrounded|surrounds|circling|circles|ring around|ring around them|circle around|circle of|encircled|enclosing|enclose|perimeter|everywhere at once|from everywhere|all over|all over the place|all over the tower|whole room|whole floor|entire floor|the whole floor|the entire room|the arena|whole arena|entire arena|area wide|aoe|area of effect|splash damage|room wide|map wide|global|worldwide|world wide|planet wide|universe wide',
      hands: 'from my hand|with my hand|my hands|my hand|both palms|my palms|my palm|palm blast|hand blast|my fingers|my finger|fingertip|fingertips|finger guns|finger gun|point at|pointing|point my finger|snap my fingers|finger snap|fingersnap|clap my hands|my arms|my arm|arm cannon from|my knuckles|my wrist|wrist|from my wrist|gauntlet|gauntlets|glove|gloves|power glove|magic glove|infinity glove|my staff|my wand|wand|wands|magic wand|staff blast|scepter|sceptre|rod|magic rod|orb in hand',
      eyes: 'my eyes|my eye|both eyes|third eye blast|eyeball|eyeballs|from my eyeballs|laser stare|death stare|evil stare|stare down|staredown|stare at|glaring|glares|gaze|gazes|gazing|look|looks|looking|looking at|glance|glancing|wink attack|blink attack|eyebrow|eyebrows|from my glasses|through my glasses|goggles blast|visor|visor blast|cyclops visor|monocle',
      mouth: 'my mouth|from my mouth|out of my mouth|mouth blast|mouth beam blast|from my lips|lips|tongue out|my tongue|from my throat|throat|vocal|vocal cords|my voice|voice|with my voice|teeth blast|from my teeth|from my nose|nose|nostrils|nostril|from my ears|ears|from my belly|belly|tummy|stomach|from my stomach|from my butt|butt|backside blast|from my back|my back|from my chest|chest|my chest|heart blast|from my heart|from my soul|soul blast|from my head|my head|my forehead|from my forehead|horn|horns|from my horns|tail blast|from my tail|my tail|wings blast|from my wings|my wings|feathers blast|from my feet|my feet|my foot|from my shoes|shoes blast|elbows blast|from my knees|my knees',
    },
    verbs: {
      shoot: 'shooting at|shot at|fires at|firing|fired|blasting at|blasted|launches|launched|launching|casting|casted|cast a|cast the|unleash a|unleash the|release a|release the|emit|emits|emitting|emission|discharge|discharges|discharged|project|projects|projecting|projection|beam them|beamed|zapping|zapped them|pew|pew pew|pewpew|pew pew pew|bang bang bang|ratatat|rat a tat|bam bam|pop pop pop|fwoosh|whoosh shot|kapow shot|shoot them|shoot him|shoot her|shoot at|aim at|aim for|point at them|fire at|fire at will|open fire|let it rip|let er rip|let loose|let fly|bombard them',
      hit: 'hitting|hits them|hit them|hit him|hit her|strike them|strike him|strike her|striking|struck them|attacking|attacked|assault them|assaulting|bash them|bashing|bashed|wreck them|wrecked|wrecking|rekt|rekd|get rekt|owned|pwned|pwn|pwnd|demolished|obliterated|annihilated|destroyed|destroying|destroys|eviscerate|decimate|decimated|devastate|devastated|ravage|ravaged|ruin|ruined|ruins|wreck him|wreck her|beat him|beat her|beat them|beat up|beating|beaten|beats|beat the|clobbered|thrash|thrashed|thrashing|trounce|pummel them|batter|battered them|bludgeon|smite them|smote|smitten|hurt them|hurt him|hurt her|hurting|harm|harming|injure|injured|damaged|damaging|kill him|kill her|kill them|killed|killing|slay|slayed|slain|slaying|slaaay|murk|murked|end him|end her|ended|ending|finish him|finish her|finished|finishing|take down|takedown|take him down|take her down|take them down|knock him|knock her|knock them|knockout punch|beat down them|stomp them|stomped them|smack him|smack her|smack them|whack him|whack her|whack them|boop him|bop him|bop her|bop them|own them|own him|cook him|cook her|cook them|cooked him|cooked them|delete|deleted them|clap them|clap him|clapped|clapped them|smoke them|smoked him|dust them|dusted|bodied|body them|body him|diff|gap|skill issue|get good|git gud|l bozo|ratio bozo|bozo|bye bye|goodbye|sayonara|hasta la vista|see ya|later loser|ez|ez clap|gg|gg ez|ggez|too easy|easy|light work|no diff|hit em|hit em up|get em|get him|get her|getem|sic him|go get em|attack time|time to fight|fight|fights|fighting|fought|battle|battles|battling|duel|dueling|clash|clashing|brawl them|scrap|scrapping|throw hands|throwing hands|square up|squared up|1v1|1v1 me|1 v 1|pvp|smackdown them|go to war|war|warfare|combat|strike now|swing|swings|swinging|swung|swing at|swing it',
      throwv: 'throw it at|throw at him|throw at her|throw at them|throws at|threw at|toss it at|tosses at|tossed at|hurl it at|hurls at|hurled at|chuck it at|chucks at|chucked at|yeet at|yeet it at|yeets at|yeeted at|fling at|flings at|flung at|lob at|lobs at|lobbed at|pitch at|pitches at|pitched at|launch at|launches at|launched at|drop it on|drops on|dropped on|dropping on|drop onto|drop it|let it drop|let it fall|bonk him with|bonk her with|bonk them with|whack him with|smack him with|hit him with|hit her with|hit them with|slap him with|slap her with|slap them with|pelt them with|pelt him with|throw',
      rainv: 'raining|rain down on|rain on|raining down on|rains on|rained on|make it rain on|let it rain|shower them with|shower him with|showering|showered|pour down|pour on|pouring|poured|drizzle on|sprinkle on|dump on|dump it on|dumping|dumped|bucket on|bucket of|ice bucket|ice bucket challenge|water bucket|from the sky drop|drop from above|drop from the sky|fall on them|fall on him|fall on her|fall from|fall from the sky|falling on|hail on|hail down on|it rains|raining cats|air drop on',
      become: 'becomes|became|becoming a|im now a|i am now|i am now a|now i am|i will become|ill become|let me become|time to become|i turn into|i turned into|i transform into|i morph into|i evolve into|evolve me into|make me a|make me into|turn me into|transform me into|i want to be a|i want to be|i wanna be|i wanna be a|be the|be like a|act like a|pretend to be|pretend im a|disguise myself as|dress as|dressed up as|go full|full on|shapeshift into|shape shift into|morphs into|switch to|switch into|convert into|reincarnate as|reincarnated as|possess a|possess the|inhabit|jump into|merge with|fuse with|fusion with|fusion dance|fusion|fuse|merge|merging|become one with|power of the|channel the|channel my inner|inner|my inner|spirit of the|spirit animal|in the form of|form of a|form of the|shaped like a|as a',
      open: 'opening|opened|open a|open up|open the|open up a|creating|created|create a|make a|making|made|make it|make some|make the|forming|formed|form a|generating|generated|generate a|conjuring|conjured|conjure a|conjure up|manifesting|manifested|manifest a|crafting|crafted|craft a|building a|built|build a|construct|constructing|constructed|spawn a|spawning|spawned|produce|produces|produced|summon up|call up|cook up|whip up|brew|brewing|brewed|brew a|draw|drawing|drew a|draw a|paint|painting|painted|sketch|doodle|doodled|imagine a|dream up|invent|invented|inventing|engineer|engineered|design|designed|craft up|cast up|weave|weaving|woven|forge a|forged|shape|shaping|shaped|sculpt|sculpted|mold|molded|grow a|grow some|plant|plant a|planted|plant some|deploy|deployed|deploying|set up|setup|place|placed|place a|put|put a|put down|install|installed|activate a|turn on|switch on|power on|start|start a|begin|initiate|trigger|triggers|triggered|unleash it|bring about|cause|causes|caused|create an|make an|use a|use the|use my|uses a|using a|using my|with a|with the|with my|equip|equipped|equip a|wield|wields|wielding|holding a|hold a|grab a|grab my|pick up a|take out|takes out|pull out|pulls out|whip out|whips out|bust out|break out|bring out a|reveal|reveals|unsheathe|unsheath|draw my|ready my|load|loaded|loading a|aim my|point my',
      freezev: 'freeze him|freeze her|freeze it|freeze everyone|freeze them solid|freeze em|freezing them|froze them|froze him|froze her|frozen them|ice him|ice her|ice them|ice em|turn them to ice|turn him to ice|turn her to ice|make them freeze|make him freeze|encase in ice|encase them in ice|lock in ice|trap in ice|put them on ice|put him on ice|on ice|put in the freezer|in the freezer|stick in the fridge|in the fridge',
      defendv: 'protect|protects|protecting myself|protect the|shelter|sheltering|take shelter|cover me|covering|cover myself|guard me|guard myself|defend me|defending|defending myself|defend against|keep safe|stay safe|keep me alive|stay alive|survive|surviving|save myself|safe me|block everything|block all|block it all|block attacks|stop the attack|stop his attack|stop her attack|stop their attack|stop that|stop it now|not today|you shall not pass|none shall pass|they shall not pass|halt|hold up|wait|hold on|timeout please|time out please|pause please|stop|stop stop|no no no|nope nope|nuh uh|nah|nope not today|not happening|denied|deny|rejected|reject|declined|decline|refuse|refused|blocked by|shielded by|protected by|defended by|guarded by|saved by',
      healv: 'heal myself up|heal me up|heal up now|heal now|need healing|need a heal|need health|need hp|low hp|low health|i need a doctor|call a doctor|doctor please|medic please|medic!|need a medic|eat an|eat some|eat my|eat the|eats a|ate a|ate some|eating a|drink an|drink the|drink my|drink some|drinks a|drank a|drank some|drinking a|chug|chugs|chugging|chugged|chug a|sip|sips|sipping|sip a|swallow a|gulp down|munch on a|nibble on|have a snack|have a|snack on|grab a snack|take a pill|take medicine|take my medicine|use a potion|use potion|use a medkit|use medkit|use a bandage|put on a bandage|patch myself|patch myself up|bandage myself|band aid myself|fix myself up|kiss it better|feel good|feel great|i feel better|rest up|resting|lie down|lay down|sit down|take five|chillax|recover hp|regain|regain health|regaining|refill|refill health|top up|topped up|health refill',
      flyv: 'flying|flew|flown|fly up|fly high|fly into the air|take flight|takes flight|soaring|soared|soars|hovering|hovered|hovers|gliding|glided|glides|levitate myself|float up|float myself|floating up|wings out|flap|flapping|flaps|flutter|fluttering|airborne me|jet off|jetting|rocket away|blast off away|go airborne|up into the sky|into the clouds|above the clouds|sky dive|skydive|skydiving|parachute away|base jump|wingsuit|bird mode|plane mode|superman fly|fly like superman|up up and away me',
      teleportv: 'teleport behind him|teleport behind her|teleport behind them|teleport behind you|tp behind him|tp behind them|warp behind|warp behind them|blink behind|blink behind them|appear behind|appear behind them|appears behind|reappear|reappear behind|reappears|show up behind|pop up behind|sneak behind|get behind them|go behind them|run behind them|circle behind|flank|flanking|flanked|teleport away|teleport out|teleport to safety|teleport somewhere|teleport anywhere|teleport across|teleport home|teleport up|teleport above',
    },
    targets: {
      them: 'em|ya|u|ur|his face|her face|their face|your face|ur face|face|faces|the face|in the face|in his face|in her face|in your face|in their face|right in the face|in the nose|the nose|the head|his head|her head|their head|the stomach|in the stomach|in the gut|the gut|his gut|the chest|the body|his body|her body|their body|the legs|the arms|the enemy|the opponent|the boss|the bad guy|the villain|the monster|that guy|this guy|that dude|this dude|that kid|this kid|the kid|the other kid|the bot|bot|robot enemy|computer|cpu|the computer|the cpu|ai opponent|the ai|player 2|player two|p2|player 1|player one|p1|other player|enemy player|the noob|that noob|this noob|noob enemy|loser|the loser|the tower|the whole tower|whole tower|this tower|the floor|the whole floor|the room|the building|the arena|the whole world|the universe|the whole universe|the galaxy|everybody|everyone here|all of you|you all|yall|y all|my enemy|my enemies|enemies|foes|rivals|opponents|nemesis|archenemy|arch enemy|my rival|my opponent|my nemesis|the champ|the champion|the king|the boss man|big guy|little guy|buddy|pal|friend enemy|mister|mr|sir|madam|ma am|bro enemy|little brother|little sister|big brother|big sister|brother|sister|dad|mom',
    },
    fillers: {
      filler: 'an|um|uh|uhh|umm|hmm|erm|well|oh|ohh|ah|ahh|wow|whoa|woah|omg|oh my god|oh my gosh|gosh|golly|gee|jeez|dang|darn|heck|frick|fricking|freaking|flipping|flippin|crikey|yikes|yay|yippee|woohoo|woo|alright|all right|aight|ight|bet|okie|okey|k|kk|mhm|uh huh|so like|like literally|basically|essentially|honestly|lowkey|highkey|ngl|tbh|imo|idk|idc|btw|fyi|irl|rn|smh|ong|fr fr|frfr|bruh|bruv|guys|yo|yoo|yooo|ayo|ayy|ay|hey there|hi|hello|howdy|sup|wassup|whats up|good|nice|cool|dope|neat|sweet|awesome sauce|yesss|yess|ya|yep|yup|sure|maybe|perhaps|probably|definitely|obviously|of course|ofc|whatever|anyway|anyways|meanwhile|also|plus|and then|after that|next|first|firstly|second|secondly|finally|lastly|at last|my turn|your turn|its my turn|watch this|check this out|behold|witness|look at this|lookie|here goes|here we go|here it comes|incoming|get ready|ready set go|on three|1 2 3|3 2 1|say goodbye|prepare yourself|attempts|keeps|keep on|still|again|once more|one more time|over and over|repeatedly|nonstop|non stop|always|every time|whenever|wherever|whatever happens|no matter what|at the same time|together|while|during|before|after|until|because|cause|cuz|since|so that',
    },
  };
  for (const cat in MORE) {
    for (const key in MORE[cat]) {
      const e = (cat === 'elements' ? elements : cat === 'forms' ? forms : cat === 'effects' ? effects : cat === 'intensity' ? intensity
        : cat === 'sizes' ? sizes : cat === 'counts' ? counts : cat === 'speeds' ? speeds : cat === 'origins' ? origins
          : cat === 'verbs' ? verbs : cat === 'targets' ? targets : fillers)[key];
      if (e) e.words = e.words + '|' + MORE[cat][key];
    }
  }

  // the special moves own their words: drop them from the older forms, then add the specials to `forms`
  const OWNED = Object.create(null);
  for (const k in NEW_FORMS) for (const w of NEW_FORMS[k].words.split('|')) OWNED[w] = k;
  for (const k in forms) forms[k].words = forms[k].words.split('|').filter((w) => !OWNED[w]).join('|');
  for (const k in NEW_FORMS) { NEW_FORMS[k].pri = 1; forms[k] = NEW_FORMS[k]; }

  // ---------------- BLOCKED (kid safety) ----------------
  // A SHORT list of the most common rude, sexual, hateful and real-world-violence words. They are never in the
  // dictionary. The reader still makes a move from the rest of the text (it never refuses), but if any of these
  // appear the move gets a generic name and the words are not echoed back. Stored ROT13 so the source file
  // doesn't spell them out; decoded once at load. `blockedPrefixes` also catch "<root>ing", "<root>er"...;
  // `blockedPhrases` are word sequences where each word matches the start of a typed word.
  function rot13(s) { return s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97)); }
  const blocked = 'shpx fuvg ovgpu phag qvpx pbpx chffl cravf intvan frk frkl frkhny cbea cbeab ahqr ahqrf anxrq obbo obbof gvg gvgf gvggl gvggvrf nff nffrf nffubyr onfgneq fyhg juber encr encrq encvat encvfg anmv anmvf uvgyre xxx vfvf greebevfg greebevfgf greebevfz fhvpvqr xlf xzf avttre avttn snttbg snt sntf ergneq ergneqrq genaal puvax fcvp xvxr qlxr gjng jnax jnaxre phz ubeal zbyrfg zbyrfgre crqb crqbcuvyr trabpvqr ubybpnhfg ylapu ylapuvat wvunq urvy'.split(' ').map(rot13);
  const blockedPrefixes = 'shpx fuvg ovgpu phag cbea avtt sntt encvfg ergneq juber fyhg zbyrfg crqbcuvy'.split(' ').map(rot13);
  const blockedPhrases = 'fpubby fubbg|znff fubbg|fubbg hc gur fpubby|fubbg hc n fpubby|fubbg hc zl fpubby|fubbg hc fpubby|fubbg gur fpubby|fubbg zl fpubby|obzo gur fpubby|obzo zl fpubby|oybj hc gur fpubby|xvyy zlfrys|xvyy lbhefrys|xvyyvat zlfrys|unat zlfrys|unat lbhefrys|phg zlfrys|9 11|gjva gbjref|juvgr cbjre'.split('|').map(rot13);

  // ---------------- EMOJI typed as words ----------------
  // "🔥🐉" reads as "fire dragon". Every subject's own emoji also reads as that subject (added by the reader).
  const emojiWords = {
    '🔥': 'fire', '❄️': 'ice', '🧊': 'ice', '☃️': 'snow', '⛄': 'snow', '⚡': 'lightning', '🌩️': 'lightning', '⛈️': 'storm',
    '💧': 'water', '💦': 'splash', '🌊': 'tsunami', '🌪️': 'tornado', '🌀': 'vortex', '💨': 'wind', '🍃': 'leaf', '🌿': 'nature',
    '🌱': 'nature', '🌸': 'petals', '🌹': 'rose', '💥': 'explosion', '💣': 'bomb', '🧨': 'dynamite', '🎆': 'fireworks', '🎇': 'fireworks',
    '☢️': 'nuclear', '☣️': 'toxic', '☠️': 'poison', '🤢': 'poison', '🤮': 'vomit', '🌋': 'lava', '⭐': 'star', '🌟': 'star', '✨': 'sparkle',
    '💫': 'dizzy', '🌈': 'rainbow', '❤️': 'love', '💖': 'love', '💕': 'love', '😍': 'love', '🥰': 'love', '😘': 'kiss', '💋': 'kiss',
    '💔': 'curse', '👻': 'ghost', '🕳️': 'black hole', '🌑': 'void', '🌌': 'cosmic', '🪐': 'planet', '☄️': 'meteor', '🌙': 'moon',
    '☀️': 'sun', '🌞': 'sun', '⏰': 'time', '⌛': 'time', '⏳': 'time', '🕰️': 'time', '🧲': 'magnet', '🍬': 'candy', '🍭': 'candy',
    '🎵': 'music', '🎶': 'music', '📢': 'shout', '📣': 'shout', '🔊': 'loud', '🌫️': 'fog', '💭': 'dream', '💤': 'sleep', '😴': 'sleep',
    '🛡️': 'shield', '🧱': 'wall', '🗡️': 'sword', '⚔️': 'sword', '🔪': 'knife', '🏹': 'arrow', '🔫': 'blaster', '🪃': 'boomerang',
    '👊': 'punch', '🤜': 'punch', '🤛': 'punch', '✊': 'punch', '🥊': 'punch', '🦵': 'kick', '🦶': 'kick', '👋': 'slap', '🤚': 'slap',
    '💪': 'power up', '🏃': 'dodge', '🏃‍♂️': 'dodge', '🏃‍♀️': 'dodge', '🤸': 'dodge', '🩹': 'heal', '💊': 'heal', '💉': 'heal',
    '🍀': 'lucky', '😂': 'laugh', '🤣': 'laugh', '😜': 'silly', '🤪': 'crazy', '😡': 'rage', '🤬': 'rage', '😤': 'rage', '😈': 'demon',
    '😱': 'scare', '🥶': 'freeze', '🥵': 'burn', '🧠': 'psychic', '👁️': 'eye', '👀': 'eyes', '🌀🌀': 'vortex', '🎯': 'aim',
    '🪞': 'mirror', '🔄': 'reverse', '🔁': 'reverse', '↩️': 'reflect', '🚫': 'block', '⛔': 'block', '🛑': 'stop', '⏸️': 'pause',
    '⏪': 'rewind', '🔒': 'cage', '⛓️': 'chains', '🕸️': 'web', '🧪': 'acid', '🦠': 'virus', '👾': 'glitch', '💾': 'digital',
    '💻': 'hack', '🌐': 'cosmic', '💯': 'super', '‼️': 'super', '❗': 'super', '🆙': 'power up', '⬆️': 'uppercut', '⬇️': 'slam',
    '💎': 'crystal', '🪨': 'rock', '⛰️': 'mountain', '🏔️': 'mountain', '🌵': 'cactus', '🍄': 'mushroom', '🌍': 'planet', '🌎': 'planet',
    '🌏': 'planet', '🪄': 'magic', '🔮': 'psychic', '🧙': 'wizard', '🩸': 'blood', '🦴': 'bone', '💩': 'stinky', '🧻': 'toilet paper',
  };

  // Common English words that carry no move meaning. They are skipped (never typo-matched to a real word).
  const STOP = 'the and with into onto of at on in to my me that this then so like just use uses using does did lets let gonna ' +
    'wanna are was will would can could should please okay yes yeah now hey bro dude literally actually kinda thing ' +
    'stuff their his its your our out for from all them him her what when where who whom whose why how which there ' +
    'here these those have has had having get gets got gotten getting give gives gave given giving put puts take ' +
    'takes took taken taking some any each other another only also than too very much many more most such same own ' +
    'both either neither whole entire about across after again against along among before beside besides between ' +
    'beyond during except inside near off outside past since through toward towards until upon within without while ' +
    'because although though unless whether if else or nor but yet not been being were am isnt arent wasnt werent ' +
    'doesnt didnt cant couldnt shouldnt wouldnt wont im ive ill id youre youve youll hes shes theyre theyve weve ' +
    'whats thats theres heres whos goes going went come comes came coming say says said tell told see saw seen ones ' +
    'someone something somebody anyone anything anybody everybody nobody none every way ways even ever still really ' +
    'things kind sort type lot lots bit himself herself itself myself yourself ourselves themselves yourselves ' +
    'yours ours theirs hers make sure guy guys gotta lemme gimme dunno sorta shall may might must ought needs ' +
    'needed want wants wanted try tries tried know knows knew feels felt seem seems seemed able unable ok oh uh um ' +
    'well different ago almost already always often sometimes soon therefore thus';
  for (const w of STOP.split(' ')) if (w) stopwords[w] = 1;

  return { statusList, elements, forms, subjects, sizes, counts, speeds, origins, effects, intensity, verbs, targets, fillers, stopwords,
    blocked, blockedPrefixes, blockedPhrases, emojiWords };
});
