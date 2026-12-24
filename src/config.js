/** Shared settings. Coordinates and movement speeds are in world pixels. */
export const CONFIG = Object.freeze({
  viewport: { width: 768, height: 432 },
  world: { width: 1728, height: 960 },
  collisionRadius: 10,
  maxDelta: 0.05,
  cat: { health: 100, sprintDrain: 22, staminaRegen: 15, followDistance: 52 },
  human: { health: 36, walkSpeed: 36, fleeSpeed: 60, sightRange: 150, threatMemory: 1.5, radius: 10, injuredTime: 2, conversionTime: 5 },
  zombie: { patrolSpeed: 24, chaseSpeed: 60, sightRange: 150, strikeRange: 22, damage: 12, cooldown: 1.1 },
  directions: { south: 0, west: 1, east: 2, north: 3 },
  assets: {
    ashWalk: 'assets/cats/ash-walk.png',
    ashSprint: 'assets/cats/ash-idle-sprint.png',
    mochiWalk: 'assets/cats/mochi-walk.png',
    mochiSprint: 'assets/cats/mochi-idle-sprint.png',
    ashZombie: 'assets/cats/ash-zombie-walk.png',
    mochiZombie: 'assets/cats/mochi-zombie-walk.png'
  }
});

/** Optional cosmetic atlases; ordered independently of gameplay and cat assets. */
export const HUMAN_ZOMBIE_ASSETS = Object.freeze({
  tanPolo: 'assets/humans/zombie-tan-polo-walk.png',
  teal: 'assets/humans/zombie-teal-walk.png',
  rust: 'assets/humans/zombie-rust-walk.png',
  plum: 'assets/humans/zombie-plum-walk.png',
  mustard: 'assets/humans/zombie-mustard-walk.png',
  sage: 'assets/humans/zombie-sage-walk.png',
  maroon: 'assets/humans/zombie-maroon-walk.png',
  navy: 'assets/humans/zombie-navy-walk.png'
});
const HUMAN_ZOMBIE_KEYS = Object.keys(HUMAN_ZOMBIE_ASSETS);
export function humanZombieVariant(index) {
  return HUMAN_ZOMBIE_KEYS[index % HUMAN_ZOMBIE_KEYS.length];
}

/** Four approved identities, each with three 4×4 atlases and one 2×4 pose atlas. */
export const SURVIVOR_ASSETS = Object.freeze(Object.fromEntries(
  Object.entries({blueJacket:'blue-jacket',gray:'gray',olive:'olive',burgundy:'burgundy'}).flatMap(([id,file]) =>
    Object.entries({Walk:'walk',Sprint:'idle-sprint',Transition:'transition-poses',Converted:'converted-walk'}).map(([kind,suffix]) =>
      [id+kind, Object.freeze({src:'assets/humans/survivor-'+file+'-'+suffix+'.png',columns:kind==='Transition'?2:4})]))
));
