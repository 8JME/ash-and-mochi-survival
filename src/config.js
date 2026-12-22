/** Shared settings. Coordinates and movement speeds are in world pixels. */
export const CONFIG = Object.freeze({
  viewport: { width: 768, height: 432 },
  world: { width: 1728, height: 960 },
  collisionRadius: 10,
  maxDelta: 0.05,
  cat: { health: 100, sprintDrain: 22, staminaRegen: 15, followDistance: 52 },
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
