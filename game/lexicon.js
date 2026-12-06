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
    snow: { words: 'snow|snowball|snowflake|snowstorm|flurry|powder snow', colors: ['#ffffff', '#dff4ff', '#bfe6ff'], particle: 'snow', effect: 'slow', adj: 'Snowy', defaultForm: 'orb', counters: ['fire'] },
    lightning: { words: 'lightning|thunder|thunderbolt|electric|electricity|shock|zap|volt|voltage|spark|sparky|static|tesla|storm bolt|electro|lightening|charged|plasma bolt|taser', colors: ['#fff35a', '#7fd4ff', '#ffffff'], particle: 'spark', effect: 'stun', adj: 'Thunder', defaultForm: 'bolt', counters: ['water', 'metal'] },
    water: { words: 'water|aqua|wet|splash|ocean|sea|wave|tidal|hydro|river|rain water|liquid|tide|flood|torrent|soak|drench|puddle|lake', colors: ['#2fa8ff', '#9ee7ff', '#0a5cff'], particle: 'droplet', effect: 'push', adj: 'Tidal', defaultForm: 'wave', counters: ['fire', 'lava', 'sand', 'acid'] },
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
    lava: { words: 'lava|magma|molten|volcanic|volcano fire|obsidian|eruption|pyroclastic|hot rock', colors: ['#ff3d00', '#ffb300', '#7a0d00'], particle: 'ember', effect: 'burn', adj: 'Molten', defaultForm: 'pillar', power: 0.5, counters: ['ice', 'metal'] },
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
    slam: { words: 'ground pound|ground slam|smash|crush down|elbow drop from|belly flop|butt slam|meteor slam|hulk smash|stomp down|pound', delivery: 'area', power: 5, charge: 0.4, title: 'Smash', effects: ['stun'], origin: 'above' },
    // --- weapons ---
    blade: { words: 'sword|blade|katana|slash|slice|cut|dagger|knife|sabre|saber|lightsaber|light saber|cutlass|rapier|machete|scimitar|claymore|excalibur|sword slash|cleave|stab|lunge|parry strike', delivery: 'melee', power: 4.5, charge: 0.25, title: 'Slash', effects: [] },
    hammer: { words: 'hammer|mallet|mjolnir|warhammer|sledgehammer|club|mace|bat|baseball bat|frying pan|pan|crowbar|stick|staff|bo staff|nunchucks|nunchuck', delivery: 'melee', power: 5, charge: 0.35, title: 'Hammer', effects: ['stun'] },
    axe: { words: 'axe|battle axe|scythe|halberd|glaive|sickle|reaper', delivery: 'melee', power: 5, charge: 0.35, title: 'Axe' },
    whip: { words: 'whip|lash|chain|chains|rope|lasso|tentacle whip|flail|grapple hook|grappling hook|hook shot', delivery: 'beam', power: 4, charge: 0.25, title: 'Whip', effects: ['pull'], dmg: 0.9 },
    spear: { words: 'spear|javelin|lance|trident|pike|harpoon|pitchfork', delivery: 'projectile', power: 4.5, charge: 0.3, title: 'Spear', subjectSlot: false },
    // --- projectiles ---
    orb: { words: 'ball|orb|sphere|bolt ball|fireball|energy ball|spirit bomb|blast ball|globe|bubble shot|rasengan|hadouken|shot|projectile|bullet|pellet|cannon|cannonball shot|glob|blob|wad|throwing star', delivery: 'projectile', power: 4, charge: 0.3, title: 'Orb' },
    bolt: { words: 'bolt|zap bolt|lightning bolt|thunderbolt strike|smite|strike down|thunder strike', delivery: 'rain', power: 5, charge: 0.35, title: 'Bolt', origin: 'sky', maxCount: 6 },
    arrow: { words: 'arrow|arrows|bow|crossbow|bolt arrow|dart|darts|needle|needles|quill|quills|blowdart|sniper|snipe', delivery: 'projectile', power: 3.5, charge: 0.3, title: 'Arrow', maxCount: 12 },
    shards: { words: 'shards|spikes|spike|icicles|thorn shot|shard storm|splinters|kunai|shuriken|ninja star|ninja stars|razor|razors|blades flying|flechette|nails|tacks|pins|darts storm|confetti', delivery: 'projectile', power: 4, charge: 0.3, title: 'Shards', maxCount: 12 },
    missile: { words: 'missile|missiles|rocket|rockets|torpedo|rpg|bazooka|homing missile|icbm|launcher|firework rocket|bottle rocket|rocket launcher', delivery: 'projectile', power: 6, charge: 0.55, title: 'Missile', effects: ['push'], maxCount: 8 },
    bomb: { words: 'bomb|bombs|grenade|grenades|mine|landmine|dynamite stick|tnt barrel|sticky bomb|bomb throw|molotov|water balloon|balloon|pipe bomb|cherry bomb', delivery: 'projectile', power: 5.5, charge: 0.45, title: 'Bomb', effects: ['push'], arc: true, maxCount: 6 },
    disc: { words: 'disc|disk|frisbee|boomerang|chakram|saw blade|sawblade|buzzsaw|yo yo|yoyo|ring blade|shield throw|captain shield', delivery: 'projectile', power: 4, charge: 0.3, title: 'Disc' },
    // --- beams ---
    beam: { words: 'beam|laser|lazer|ray|kamehameha|kamehame|hyper beam|death ray|eye laser|eye lasers|laser eyes|lazer eyes|energy beam|mega beam|ion cannon|particle beam|solar beam|charged beam|blaster|laser gun|ray gun|phaser|zapper|freeze ray|shrink ray', delivery: 'beam', power: 6, charge: 0.55, title: 'Beam' },
    breath: { words: 'breath|breathe|breathes|breathing|flamethrower|spit|spray|hose|fire hose|exhale|sneeze|burp|cough|vomit|puke|blow out|dragon breath', delivery: 'beam', power: 5, charge: 0.4, title: 'Breath', dmg: 0.95 },
    // --- areas on the opponent ---
    explosion: { words: 'explosion|explode|nova|supernova|big bang|detonation|kaboom|blast zone|burst|implosion|blow up|blowup|self destruct|mushroom cloud|eruption blast', delivery: 'area', power: 6.5, charge: 0.6, title: 'Explosion', effects: ['push'] },
    shockwave: { words: 'shockwave|shock wave|ring|pulse|sonic boom|wave pulse|stomp wave|clap|thunderclap|thunder clap|roar wave|airwave|emp|pulse wave|force push|push away|repulse', delivery: 'wave', power: 4.5, charge: 0.35, title: 'Shockwave', effects: ['push'] },
    storm: { words: 'storm|thunderstorm|rain cloud|raincloud|hailstorm|lightning storm|tempest|monsoon|weather|cloud burst|acid rain cloud', delivery: 'rain', power: 6.5, charge: 0.65, title: 'Storm', origin: 'sky', maxCount: 10 },
    cage: { words: 'cage|trap|prison|jail|bars|box them|ice block|freeze them|entomb|encase|seal|imprison|bind|binding|net|web|spider web|handcuffs|restrain|lock up|snare|bubble trap|coffin', delivery: 'area', power: 5, charge: 0.5, title: 'Trap', effects: ['stun'], dmg: 0.6 },
    curse: { words: 'curse|hex|jinx|voodoo|spell on|bad luck|doom spell|cursed mark|enchant|polymorph|turn them into|transform them|shrink them|frog them|make them|hypnotize them', delivery: 'area', power: 4.5, charge: 0.5, title: 'Curse', effects: ['weaken'], dmg: 0.7 },
    gravitywell: { words: 'gravity well|gravity field|crush field|gravity crush|pull field|tractor beam|magnet pull|levitate them|float them|lift them|throw them up|launch them|telekinesis throw', delivery: 'area', power: 6, charge: 0.55, title: 'Gravity Well', effects: ['lift'] },
    timestop: { words: 'time stop|stop time|freeze time|za warudo|the world|pause|pause button|time freeze|slow time|rewind time|time warp', delivery: 'area', power: 7, charge: 0.7, title: 'Time Stop', effects: ['stun', 'slow'], dmg: 0.5 },
    // --- from the sky ---
    meteor: { words: 'meteor|meteors|meteorite|asteroid|comet|comets|falling star|shooting star|moon drop|drop the moon|planet|meteor shower|orbital strike|satellite|space rock|airstrike|air strike|nuke from|bombing run|carpet bomb', delivery: 'rain', power: 7.5, charge: 0.9, title: 'Meteor', origin: 'sky', maxCount: 8, effects: ['stun'] },
    rain: { words: 'rain|raining|rain down|shower|downpour|drop|drops|fall from|falling|hail of|avalanche of|it rains|make it rain|pour', delivery: 'rain', power: 5, charge: 0.5, title: 'Rain', origin: 'sky', subjectSlot: true, maxCount: 12 },
    // --- from the ground ---
    pillar: { words: 'pillar|pillars|column|eruption|erupt|geyser|volcano|spike up|stone spike|rock spike|earth spike|rising rock|ground spike|wall slam|uprising|tower|obelisk|stalagmite|monolith', delivery: 'ground', power: 5.5, charge: 0.45, title: 'Pillar', effects: ['lift'] },
    quake: { words: 'earthquake|quake|tremor|fissure|crack|split the ground|sinkhole|tectonic|seismic|landslide|rockslide|ground shake|shake the ground', delivery: 'ground', power: 6, charge: 0.6, title: 'Quake', element: 'earth', effects: ['stun'] },
    vines: { words: 'vines|roots|tentacles|tentacle|grab from ground|hands from the ground|zombie hands|kraken arms|seaweed|vine whip|thorn vines|beanstalk|tree attack', delivery: 'ground', power: 5, charge: 0.45, title: 'Vines', effects: ['stun', 'slow'] },
    // --- vortexes ---
    blackhole: { words: 'black hole|blackhole|singularity|wormhole|event horizon|vortex|portal|rift|void portal|dimension rift|warp hole|sucky hole|vacuum cleaner|suck them in|suction', delivery: 'vortex', power: 8.5, charge: 1.0, title: 'Black Hole', element: 'void', effects: ['pull'] },
    tornado: { words: 'tornado|tornados|tornadoes|twister|cyclone|whirlwind|hurricane|typhoon|spin|spinning|whirlpool|maelstrom|vortex wind|dust devil|fire tornado|firenado|sharknado', delivery: 'vortex', power: 6, charge: 0.6, title: 'Tornado', effects: ['lift'] },
    // --- waves across the floor ---
    wave: { words: 'wave|tsunami|tidal wave|flood|avalanche|stampede|wall of|surge|torrent|mudslide|lava flow|sea of|ocean of|river of|wave of', delivery: 'wave', power: 6.5, charge: 0.6, title: 'Wave', effects: ['push'] },
    // --- creatures & objects ---
    summon: { words: 'summon|summons|call|calls|call forth|unleash|release|conjure|spawn|send|sends|bring|bring out|army of|horde|horde of|pack of|swarm|swarm of|legion|minions|pet|pets|companion|familiar|clone attack|clones', delivery: 'summon', power: 5, charge: 0.55, title: 'Summon', subjectSlot: true, maxCount: 12 },
    throw: { words: 'throw|throws|toss|tosses|hurl|hurls|chuck|chucks|yeet|yeets|launch|launches|fling|flings|pitch|lob|catapult|slingshot|kick a|drop a|drops a|fire a', delivery: 'throw', power: 4.5, charge: 0.4, title: 'Throw', subjectSlot: true, arc: true, maxCount: 12 },
    charge: { words: 'drive|drives|ride|rides|riding|crash|crash into|run over|ram into|bulldoze|steamroll|car crash|drive into|fly into|dive bomb|divebomb|nosedive|kamikaze', delivery: 'charge', power: 6, charge: 0.5, title: 'Crash', subjectSlot: true, effects: ['push'] },
    transform: { words: 'become|becomes|turn into|turns into|transform|transforms|transform into|shapeshift|morph|morph into|evolve|evolve into|mega evolve|super saiyan|go super|hulk out|power form|final form|ultra instinct|bankai|beast mode|titan form|giant form', delivery: 'self', role: 'buff', power: 6, charge: 0.8, title: 'Transform', subjectSlot: true },
    // --- defence ---
    shield: { words: 'shield|shields|barrier|force field|forcefield|protect|protection|guard|block|blocks|blocking|defend|defense|defence|bubble shield|ward|safe|protego|umbrella|parry|deflect', delivery: 'self', role: 'defend', power: 4, charge: 0.12, title: 'Shield', duration: 2.2 },
    wall: { words: 'wall|walls|fortress|fort|castle wall|rampart|bunker|great wall|brick wall|stone wall|ice wall|fire wall|firewall|blockade|bulwark|pillow fort|cover|hide behind', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Wall', duration: 2.6 },
    dome: { words: 'dome|bubble|cocoon|shell|igloo|bunker dome|snow globe|hamster ball|safe room|panic room|vault', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Dome', duration: 2.8 },
    armor: { words: 'armor|armour|helmet|plate armor|iron skin|stone skin|steel skin|diamond skin|exoskeleton|power armor|iron man suit|suit up|mech suit|harden|tough|toughen|invincible|invulnerable|immortal|cant be hurt|god mode|unbreakable', delivery: 'self', role: 'defend', power: 6, charge: 0.3, title: 'Armor', duration: 3.4 },
    reflect: { words: 'reflect|reflects|mirror|mirrors|bounce back|send it back|return to sender|counter|counters|counter attack|counterattack|reverse|uno reverse|reverse card|rebound|ricochet|parry back|deflect back|rubber|nope', delivery: 'self', role: 'defend', power: 5, charge: 0.12, title: 'Reflect', duration: 1.4, reflect: true },
    dodge: { words: 'dodge|dodges|evade|evades|duck|jump|jumps|leap|roll|backflip|flip|sidestep|side step|matrix dodge|bullet time|run away|escape|hide|move away|avoid|jump away|fly up|fly away|zoom away', delivery: 'self', role: 'defend', power: 3, charge: 0.05, title: 'Dodge', duration: 0.9, evade: true },
    teleport: { words: 'teleport|teleports|blink|warp|phase|phase out|vanish|disappear|invisible|invisibility|go invisible|turn invisible|shadow step|instant transmission|apparate|beam me up|intangible|ghost through|phase through', delivery: 'self', role: 'defend', power: 4.5, charge: 0.1, title: 'Teleport', duration: 1.2, evade: true },
    absorb: { words: 'absorb|absorbs|eat it|eat the attack|swallow|soak up|drink|consume|devour the attack|sponge|nullify|cancel|negate|dispel|erase|delete', delivery: 'self', role: 'defend', power: 5.5, charge: 0.2, title: 'Absorb', duration: 1.8 },
    decoy: { words: 'decoy|clone|clones of me|shadow clone|shadow clones|doppelganger|copy myself|hologram|illusion of me|body double|substitute|substitution|log', delivery: 'self', role: 'defend', power: 5, charge: 0.2, title: 'Decoy', duration: 2.2, evade: true },
    // --- healing / buffs ---
    heal: { words: 'heal|heals|healing|cure|medicine|potion|health|health potion|regenerate|regeneration|regen|restore|recover|bandage|first aid|medkit|band aid|revive|rest|nap time|eat|snack|drink potion|healthy|life|phoenix down|senzu bean|hospital|doctor', delivery: 'self', role: 'heal', power: 4, charge: 0.6, title: 'Heal' },
    powerup: { words: 'power up|powerup|charge up|rage|enrage|berserk|fury mode|focus|meditate|pump up|hype|hype up|boost|buff|level up|upgrade|super mode|mega mode|kaioken|overdrive|adrenaline|steroids|spinach|star power|super star|mushroom|training|warm up|stretch|flex|scream louder', delivery: 'self', role: 'buff', power: 5, charge: 0.7, title: 'Power Up' },
    grow: { words: 'grow|get bigger|giant mode|enlarge|supersize|huge me|grow huge|titan|mega size|grow big', delivery: 'self', role: 'buff', power: 5.5, charge: 0.7, title: 'Grow' },
  };

  // ---------------- SUBJECTS (creatures, people, objects) ----------------
  // arch: flyer walker swimmer serpent swarm giant humanoid object food vehicle building planet
  // A subject with no shape word is summoned (living) or thrown (objects). "become a X" transforms.
  const subjects = {
    dragon: { words: 'dragons|wyvern|drake|wyrm', emoji: '🐉', arch: 'flyer', element: 'fire', power: 7 },
    phoenix: { words: 'firebird', emoji: '🐦‍🔥', arch: 'flyer', element: 'fire', power: 6 },
    shark: { words: 'sharks|great white|megalodon|hammerhead', emoji: '🦈', arch: 'swimmer', element: 'water', power: 5, effect: 'drain' },
    trex: { words: 't rex|trex|tyrannosaurus|dinosaur|dinosaurs|dino|raptor|velociraptor|spinosaurus|triceratops|godzilla', emoji: '🦖', arch: 'walker', power: 6 },
    wolf: { words: 'wolves|werewolf|dire wolf|husky|fox', emoji: '🐺', arch: 'walker', power: 4 },
    bear: { words: 'bears|grizzly|polar bear|panda|teddy bear', emoji: '🐻', arch: 'walker', power: 5 },
    lion: { words: 'lions|tiger|tigers|panther|leopard|cheetah|jaguar|cat|cats|kitten|kitty', emoji: '🦁', arch: 'walker', power: 4.5 },
    bee: { words: 'bees|wasp|wasps|hornet|hornets|bumblebee|killer bees', emoji: '🐝', arch: 'swarm', element: 'poison', power: 3, effect: 'poison' },
    bat: { words: 'bats|vampire bat', emoji: '🦇', arch: 'swarm', element: 'shadow', power: 3 },
    snake: { words: 'snakes|serpent|cobra|python|viper|anaconda|basilisk', emoji: '🐍', arch: 'serpent', element: 'poison', power: 4, effect: 'poison' },
    kraken: { words: 'octopus|squid|leviathan|sea monster', emoji: '🐙', arch: 'serpent', element: 'water', power: 7 },
    whale: { words: 'whales|blue whale|orca|killer whale', emoji: '🐋', arch: 'swimmer', element: 'water', power: 7 },
    eagle: { words: 'eagles|hawk|falcon|bird|birds|crow|crows|raven|owl|pigeon|pigeons|seagull', emoji: '🦅', arch: 'flyer', element: 'wind', power: 3.5 },
    spider: { words: 'spiders|tarantula|scorpion', emoji: '🕷️', arch: 'swarm', element: 'poison', power: 3, effect: 'slow' },
    ghost_s: { words: 'ghost army|spirits|ghosts|specter|banshee', emoji: '👻', arch: 'flyer', element: 'ghost', power: 4 },
    zombie: { words: 'zombies|undead|skeleton|skeletons|mummy|mummies|ghoul', emoji: '🧟', arch: 'humanoid', element: 'poison', power: 4 },
    robot: { words: 'robots|mech|mecha|android|cyborg|terminator|transformer|gundam', emoji: '🤖', arch: 'humanoid', element: 'metal', power: 6 },
    ninja: { words: 'ninjas|samurai|assassin|assassins', emoji: '🥷', arch: 'humanoid', power: 4.5 },
    knight: { words: 'knights|soldier|soldiers|army|warrior|warriors|viking|vikings|spartan|spartans|gladiator', emoji: '⚔️', arch: 'humanoid', element: 'metal', power: 5 },
    golem: { words: 'golems|giants|titans|colossus|ogre|troll|cyclops|monster|kaiju', emoji: '🗿', arch: 'giant', element: 'earth', power: 7 },
    alien: { words: 'aliens|ufo|ufos|martian|flying saucer', emoji: '👽', arch: 'flyer', element: 'cosmic', power: 5 },
    unicorn: { words: 'unicorns|pegasus|horse|horses|pony', emoji: '🦄', arch: 'walker', element: 'rainbow', power: 4 },
    chicken: { words: 'chickens|rooster|hen|duck|ducks|goose|geese|turkey', emoji: '🐔', arch: 'walker', power: 2.5, effect: 'confuse' },
    cow: { words: 'cows|bull|bulls|ox|buffalo|bison|rhino|rhinoceros|hippo|elephant|elephants|mammoth', emoji: '🐄', arch: 'walker', power: 5, effect: 'push' },
    penguin: { words: 'penguins|seal|walrus', emoji: '🐧', arch: 'walker', element: 'ice', power: 3 },
    gorilla: { words: 'gorillas|monkey|monkeys|ape|apes|king kong|chimp|chimpanzee|orangutan', emoji: '🦍', arch: 'walker', power: 5 },
    frog: { words: 'frogs|toad|toads', emoji: '🐸', arch: 'walker', element: 'slime', power: 2.5 },
    crab: { words: 'crabs|lobster|lobsters', emoji: '🦀', arch: 'walker', element: 'water', power: 3 },
    rat: { words: 'rats|mouse|mice|hamster|squirrel|rabbit|bunny|bunnies', emoji: '🐀', arch: 'swarm', power: 2.5 },
    dog: { words: 'dogs|puppy|puppies|doggo|pupper|golden retriever|chihuahua|pug|bulldog', emoji: '🐕', arch: 'walker', power: 3.5 },
    butterfly: { words: 'butterflies|moth|moths|fairy|fairies|pixie|pixies', emoji: '🦋', arch: 'swarm', element: 'rainbow', power: 2.5, effect: 'confuse' },
    angel: { words: 'angels|archangel|valkyrie|seraph', emoji: '👼', arch: 'flyer', element: 'light', power: 6 },
    demon: { words: 'demons|devil|imp|imps|gargoyle', emoji: '👹', arch: 'humanoid', element: 'shadow', power: 6 },
    wizard: { words: 'wizards|mage|witch|witches|sorcerer|warlock|merlin|gandalf', emoji: '🧙', arch: 'humanoid', element: 'energy', power: 5 },
    pirate: { words: 'pirates|captain|buccaneer', emoji: '🏴‍☠️', arch: 'humanoid', power: 4 },
    clown: { words: 'clowns|jester|mime', emoji: '🤡', arch: 'humanoid', element: 'chaos', power: 3, effect: 'confuse' },
    // objects
    rock_o: { words: 'rock|rocks|stone|boulders|brick|bricks', emoji: '🪨', arch: 'object', element: 'earth', power: 3 },
    anvil: { words: 'anvils|safe|piano|pianos|fridge|refrigerator|weight|ton|dumbbell|bowling ball', emoji: '🎹', arch: 'object', power: 5, effect: 'stun' },
    car: { words: 'cars|truck|trucks|bus|buses|monster truck|tank|tanks|train|trains|tractor|bulldozer|racecar|race car|taxi|limo|motorcycle|dirt bike|golf cart', emoji: '🚗', arch: 'vehicle', element: 'metal', power: 6, effect: 'push' },
    plane: { words: 'planes|jet|jets|airplane|helicopter|blimp|spaceship|space ship|rocket ship|starship|ufo ship', emoji: '✈️', arch: 'vehicle', element: 'metal', power: 6 },
    ship: { words: 'ships|boat|boats|titanic|submarine|yacht|canoe|pirate ship', emoji: '🚢', arch: 'vehicle', element: 'water', power: 6 },
    house: { words: 'houses|building|buildings|skyscraper|castle|castles|tower block|school|mcdonalds|statue of liberty|eiffel tower|pyramid|barn', emoji: '🏠', arch: 'building', power: 7, effect: 'stun' },
    moon: { words: 'the moon|moons|planet|planets|earth planet|mars|jupiter|saturn|sun itself|the sun|star itself', emoji: '🌕', arch: 'planet', element: 'cosmic', power: 8 },
    banana: { words: 'bananas|banana peel', emoji: '🍌', arch: 'food', power: 2, effect: 'confuse' },
    pizza: { words: 'pizzas|slice of pizza|burger|burgers|hamburger|hot dog|taco|tacos|sandwich|fries|nuggets|chicken nugget|donut|donuts|doughnut', emoji: '🍕', arch: 'food', power: 2.5 },
    pie: { words: 'pies|cream pie|custard pie|cake|cakes|cupcakes|tomato|tomatoes|egg|eggs|watermelon|pumpkin|coconut|pineapple|apple|apples|orange fruit|lemon|cheese|meatball|spaghetti|noodles', emoji: '🥧', arch: 'food', power: 2.5, effect: 'blind' },
    tree_o: { words: 'trees|log|logs|tree trunk', emoji: '🌳', arch: 'object', element: 'nature', power: 4 },
    toilet: { words: 'toilets|toilet paper|plunger|trash can|garbage|trash|dumpster|bin', emoji: '🚽', arch: 'object', power: 3, effect: 'confuse' },
    chair: { words: 'chairs|table|tables|couch|sofa|bed|desk|lamp|tv|television|microwave|computer screen|laptop|phone|iphone|backpack|book bag|lunchbox', emoji: '🪑', arch: 'object', power: 3 },
    ball: { words: 'basketball|football|soccer ball|baseball|tennis ball|dodgeball|volleyball|golf ball|beach ball|bowling', emoji: '🏀', arch: 'object', power: 3 },
    lacrosse: { words: 'lacrosse|lacrosse ball|lacrosse stick|lax|hockey puck|puck|hockey stick', emoji: '🥍', arch: 'object', power: 3.5 },
    sword_o: { words: 'swords|knives|daggers|spears|axes', emoji: '🗡️', arch: 'object', element: 'metal', power: 4 },
    coin: { words: 'coins|money|cash|dollars|gold coins|diamonds|gems pile|treasure|bitcoin|vbucks|robux', emoji: '🪙', arch: 'object', element: 'gold', power: 3 },
    lego: { words: 'legos|lego brick|lego bricks|blocks|minecraft block|minecraft', emoji: '🧱', arch: 'object', power: 3 },
    sock: { words: 'socks|shoe|shoes|sneaker|boot|boots|underwear|pants|shirt|hat', emoji: '🧦', arch: 'object', power: 1.5, effect: 'confuse' },
    duck_o: { words: 'rubber duck|rubber ducks|rubber ducky', emoji: '🦆', arch: 'object', power: 1.5, effect: 'confuse' },
    skull: { words: 'skulls|bones|bone', emoji: '💀', arch: 'object', element: 'shadow', power: 3 },
  };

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
    burn: { words: 'burn|burning|ignite|scorch|on fire|set on fire|sets on fire|torch them|roast|cook|toast', effect: 'burn' },
    freeze: { words: 'freeze|freezing|frozen|frostbite|ice them|chill them|solid ice', effect: 'freeze' },
    stun: { words: 'stun|stunned|stunning|knock out|knockout|ko|dizzy|daze|dazed|paralyze|paralysis|paralyzed|petrify|stone them|turn to stone|shock them|bonk them|faint', effect: 'stun' },
    poison: { words: 'poison them|poisoned|infect|infected|sicken|disease them|rot them', effect: 'poison' },
    pull: { words: 'pull|pulls|suck|sucks|suck in|drag|drags|yank|attract them|reel in|vacuum', effect: 'pull' },
    push: { words: 'push|pushes|knockback|knock back|knock away|blow away|send flying|launch away|blast away|shove|fling away|bounce|off the pedestal|off the edge|off the tower|ring out', effect: 'push' },
    lift: { words: 'lift|levitate|float|floating|up into the air|into the air|launch up|juggle|airborne|antigravity|zero gravity', effect: 'lift' },
    slow: { words: 'slow them|slowness|tired|sleepy them|sticky trap|stuck|glue them|tangle|tangled|entangle', effect: 'slow' },
    blind: { words: 'blind|blinded|blinding|flash|flashbang|flash bang|smoke screen|cant see|darkness them|sand in eyes|glitter', effect: 'blind' },
    shrink: { words: 'shrink|shrinks|shrunk|tiny them|make them small|mini them|ant size|ant sized', effect: 'shrink' },
    confuse: { words: 'confuse|confused|confusing|trick|prank|troll|trolling|dizzy spin|funny|laugh|tickle them|scare|spook|fear|terrify|embarrass|rickroll|distract|dance|dancing|disco', effect: 'confuse' },
    drain: { words: 'drain|steal health|life steal|lifesteal|siphon|leech|vampire bite|absorb their|suck their energy|soul steal|steal their', effect: 'drain' },
    weaken: { words: 'weaken|weak them|break armor|armor break|shatter|crack them|corrode them|nerf|debuff|curse them', effect: 'weaken' },
  };
  const intensity = {
    super: { words: 'super|very|really|extra|ultra|hyper|power|powered|strong|stronger|strongest|more|max|maximum|maxed|full power|full|epic|awesome|insane|crazy|extreme|deadly|ultimate|legendary|mythic|mythical|godly|divine power|turbo|omega|alpha|supreme|mighty|overpowered|op|giga|tera|massive power|devastating|lethal|brutal|savage|explosive power|beefy|raging|furious', add: 1 },
    god: { words: 'god|gods|god tier|godlike|infinite|infinity|unlimited|limitless|endless power|almighty|all powerful|omnipotent|instant kill|one shot|one hit|one hit ko|kill everything|destroy everything|destroy the universe|end the world|apocalypse|armageddon|universe ending|world ending|ragnarok|thanos snap|snap|infinity gauntlet|cheat|cheat code|hack win|win|i win|auto win|game over|unbeatable|unstoppable|1000000|nine thousand|over 9000|over nine thousand', add: 3 },
  };
  const verbs = {
    shoot: { words: 'shoot|shoots|fire|fires|blast|blasts|launch|cast|casts|unleash|beam at|zap|zaps|send out|release', delivery: 'projectile' },
    hit: { words: 'hit|hits|strike|strikes|attack|attacks|smack|whack|wallop|clobber|thump|bash|beat|destroy|obliterate|annihilate|wreck|demolish|crush|kill|defeat|hurt|damage|break|end them|finish|finish them|fatality', role: 'attack' },
    throwv: { words: 'throw at|toss at|hurl at|chuck at|drop on|drop|drops', delivery: 'throw' },
    rainv: { words: 'rain|rains|make it rain|shower them|pour', delivery: 'rain' },
    become: { words: 'become|turn into|transform into|morph into|change into|shift into|i am|im a|i am a|be a', form: 'transform' },
    open: { words: 'open|opens|create|creates|make|makes|form|forms|generate|conjure|manifest|craft|build|spawn|summon a', role: 'attack' },
    freezev: { words: 'freeze them|freezes', form: 'cage', element: 'ice' },
    defendv: { words: 'protect myself|protect me|save me|keep me safe|block it|block that|defend myself|brace|brace myself', form: 'shield', role: 'defend' },
    healv: { words: 'heal myself|heal me|drink a|eat a|patch up', form: 'heal', role: 'heal' },
    flyv: { words: 'fly|flies|soar|hover|glide', form: 'dodge', role: 'defend' },
    teleportv: { words: 'teleport behind|nothing personnel|nothing personal kid', form: 'teleport', role: 'defend' },
  };
  const targets = {
    them: { words: 'them|him|her|it|enemy|opponent|foe|target|the other guy|the other player|bad guy|villain|rival|everyone|you' },
  };
  const fillers = {
    filler: { words: 'the|and|with|into|onto|of|at|on|in|to|my|me|i|a|an|that|this|then|so|like|just|go|use|uses|using|do|does|did|lets|let|gonna|wanna|is|are|was|be|will|would|can|could|should|very much|please|ok|okay|yes|yeah|now|right now|hey|bro|dude|literally|actually|kinda|sort of|some kind of|kind of|type of|thing|stuff|their|his|its|your|our|out|up|down|over|for|from|by|as|all|it' },
  };
  const stopwords = { the: 1, and: 1, with: 1, into: 1, onto: 1, of: 1, at: 1, on: 1, in: 1, to: 1, my: 1, me: 1, that: 1, this: 1, then: 1, so: 1, like: 1, just: 1, use: 1, uses: 1, using: 1, does: 1, did: 1, lets: 1, let: 1, gonna: 1, wanna: 1, are: 1, was: 1, will: 1, would: 1, can: 1, could: 1, should: 1, please: 1, okay: 1, yes: 1, yeah: 1, now: 1, hey: 1, bro: 1, dude: 1, literally: 1, actually: 1, kinda: 1, thing: 1, stuff: 1, their: 1, his: 1, its: 1, your: 1, our: 1, out: 1, for: 1, from: 1, all: 1, them: 1, him: 1, her: 1 };

  return { statusList, elements, forms, subjects, sizes, counts, speeds, origins, effects, intensity, verbs, targets, fillers, stopwords };
});
