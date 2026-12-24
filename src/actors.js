import { CONFIG, humanZombieVariant } from './config.js';
import { sameElevation, rampWaypoint, bridgeBounds } from './elevation.js';
import { distance, clearSight, moveActor, steer } from './collision.js';

/** Create fresh entities on restart: no mutable state is shared across runs. */
export function createCats(level) {
  return [
    { name: 'Ash', ...level.spawn[0], walk: 86, sprint: 156 },
    { name: 'Mochi', ...level.spawn[1], walk: 78, sprint: 141 }
  ].map(cat => ({ ...cat, dir: 2, phase: 0, mode: 'idle', health: CONFIG.cat.health, stamina: 100, life: 'active' }));
}
export function createZombies(level) {
  // Carried zombies retain their appearance via openingId, never their new slot index.
  return level.zombies.map((spawn, i) => ({
    ...spawn, visualVariant: humanZombieVariant(spawn.openingId ? spawn.openingId - 1 : i), home: { ...spawn }, phase: 0, dir: 0, cooldown: 0, alerted: false, clock: i * 1.3
  }));
}
/** Player movement is normalized; sprint consumes recoverable stamina. */
export function updatePlayer(level, cat, input, dt, contacts = []) {
  const sprinting = input.sprint && cat.stamina > 1 && (input.dx || input.dy);
  const speed = sprinting ? cat.sprint : cat.walk;
  const moved = moveActor(level, cat, input.dx, input.dy, speed, dt,10,contacts);
  cat.mode = moved ? (sprinting ? 'sprint' : 'walk') : 'idle';
  if (moved) cat.phase += dt * (sprinting ? 12 : 7);
  cat.stamina = Math.max(0, Math.min(100, cat.stamina + dt *
    (sprinting && moved ? -CONFIG.cat.sprintDrain : CONFIG.cat.staminaRegen)));
}
/**
 * Companion tracks the leader's breadcrumb trail to navigate around corners.
 * Direct following is preferred when the path is unobstructed.
 */
export function updateCompanion(level, cat, leader, trail, dt, contacts = []) {
  const gap = distance(cat, leader);
  if (sameElevation(cat,leader)&&gap <= CONFIG.cat.followDistance) { cat.mode = 'idle'; return; }
  const target = !sameElevation(cat,leader) ? rampWaypoint(level,cat,leader) :
    clearSight(level, cat, leader) ? leader :
    trail.findLast(p => distance(p, cat) > 22 && clearSight(level, cat, p)) || leader;
  const sprinting = gap > 90;
  const moved = steer(level, cat, target, sprinting ? cat.sprint : cat.walk, dt,10,!sameElevation(cat,leader)||contacts.some(h=>sameElevation(cat,h)&&distance(cat,h)<40),contacts);
  cat.mode = moved ? (sprinting ? 'sprint' : 'walk') : 'idle';
  if (moved) cat.phase += dt * (sprinting ? 12 : 7);
  cat.stamina = Math.min(100, cat.stamina + dt * CONFIG.cat.staminaRegen);
}
/** Search cats first to break exact distance ties, otherwise the nearest eligible
 * actor wins. Each attacker searches fresh records after earlier damage. */
export function selectZombieTarget(level,zombie,cats,humans=[]){
  let target=null,kind=null,bestDistance=Infinity;
  const consider=(actor,type)=>{
    const gap=distance(zombie,actor);
    if(gap>CONFIG.zombie.sightRange||gap>=bestDistance||!clearSight(level,zombie,actor))return;
    target=actor;kind=type;bestDistance=gap;
  };
  for(const cat of cats)if((cat.life===undefined||cat.life==='active')&&cat.health>0)consider(cat,'cat');
  for(const human of humans)if(human.state==='living'&&human.health>0)consider(human,'human');
  return {target,kind};
}

/** Zombies patrol around their spawn, chase visible living targets and strike on cooldown.
 * Optional human damage callback keeps this module independent of survivor lifecycle. */
export function updateZombie(level, zombie, cats, dt, {humans=[],damageHuman:hitHuman}={}) {
  const rules = CONFIG.zombie;
  zombie.clock += dt * .35;
  zombie.cooldown = Math.max(0, zombie.cooldown - dt);
  const {target,kind}=selectZombieTarget(level,zombie,cats,humans);
  zombie.alerted = Boolean(target);
  zombie.alertedCat = kind==='cat';
  if (target && distance(zombie, target) <= rules.strikeRange) {
    // Stop accumulating pending visual turns while an enemy is stationary.
    zombie.avoidHeading = null;
    updateZombieFacing(zombie, 0, 0, dt);
    if (!zombie.cooldown && (kind==='human'||!(target.resumeGrace>0))) {
      if(kind==='human'){
        if(typeof hitHuman!=='function')throw new Error('Human targeting requires a damage handler');
        hitHuman(target,rules.damage);
      }else{
        target.health = Math.max(0, target.health - rules.damage);
        target.hit = .25;
      }
      zombie.cooldown = rules.cooldown;
    }
    return;
  }
  let destination = target || {
    x: zombie.home.x + Math.cos(zombie.clock) * 40,
    y: zombie.home.y + Math.sin(zombie.clock) * 32,bridgeId:zombie.home.bridgeId
  };
  if(!sameElevation(zombie,destination))destination=rampWaypoint(level,zombie,destination,9);
  else if(zombie.bridgeId&&!target){
    const bridge=(level.overpasses||[]).find(b=>b.id===zombie.bridgeId);
    if(bridge){
      const b=bridgeBounds(bridge,9);
      destination.x=Math.max(b.left,Math.min(b.right,destination.x));
      destination.y=Math.max(b.north+2,Math.min(b.south-2,destination.y));
    }
  }
  const speed = target ? rules.chaseSpeed : rules.patrolSpeed;
  if (zombie.catName || !target) {
    // Human patrols need the same arrival-aware steering as undead cats.
    // Preserve the existing human chase path and speed for visible targets.
    const before = {x:zombie.x, y:zombie.y};
    // Capture the facing before steer updates its raw movement direction.
    zombie.facing ??= zombie.dir;
    steer(level, zombie, destination, speed, dt, 9, true);
    const dx = zombie.x - before.x, dy = zombie.y - before.y;
    updateZombieFacing(zombie, dx, dy, dt);
    // Advance animation with distance traveled, not merely an attempted move.
    zombie.phase += Math.hypot(dx, dy) / speed * 5;
  } else {
    // Never carry a patrol detour or pending sprite turn into a human chase.
    zombie.avoidHeading = null;
    if (steer(level, zombie, destination, speed, dt, 9)) {
      zombie.phase += dt * 5;
      zombie.facing = zombie.dir;
    }
    zombie.pendingFacing = null;
    zombie.facingTime = 0;
  }
}

/**
 * Zombie sprite orientation is separate from raw steering direction.
 * A diagonal near an atlas-row boundary keeps its previous facing, and a
 * new direction must persist briefly before artwork swaps to another row.
 * Use actual displacement so sliding against a wall faces along the slide.
 */
export function updateZombieFacing(zombie, dx, dy, dt) {
  const stable = zombie.facing ?? zombie.dir;
  zombie.facing = stable;
  let desired = stable;
  if (Math.hypot(dx,dy) > 1e-6) {
    const forward = [dy, -dx, dx, -dy][stable];
    const lateral = stable === 0 || stable === 3 ? Math.abs(dx) : Math.abs(dy);
    if (forward <= 0 || lateral > forward * 1.25) {
      desired = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
    }
  }
  if (desired === stable) {
    zombie.pendingFacing = null;
    zombie.facingTime = 0;
    return;
  }
  if (zombie.pendingFacing !== desired) {
    zombie.pendingFacing = desired;
    zombie.facingTime = 0;
  }
  zombie.facingTime += dt;
  if (zombie.facingTime + 1e-9 >= .15) {
    zombie.facing = desired;
    zombie.pendingFacing = null;
    zombie.facingTime = 0;
  }
}
