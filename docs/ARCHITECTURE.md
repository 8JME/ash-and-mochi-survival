# Architecture — v0.10.0

See [README](../README.md) for setup and release history, [game design](GAME_DESIGN.md) for behavior. This describes existing source, not a second implementation.

## Runtime

Dependency-free native ES modules, HTML/CSS, Canvas 2D, Web Audio. Node.js 22+ is used only for development/test/build. GitHub Pages serves relative paths from the repository root; there is no API/server-side game state.

```text
index.html + styles.css
  main.js → input / viewport / sprites / audio / ui
      game loop → GameState.update(input, dt)
           opening story / actors / humans / collision / elevation / pickups / life-cycle
      renderer → roads / world-renderer / interior-renderer / sprites
      HUD + event-based audio consume state; rendering never mutates gameplay
```

### Module responsibilities

| Modules | Responsibility |
|---|---|
| config.js, level.js | Shared constants, map geometry, zones, spawn and item data |
| interiors.js, story.js | Interior map/obstacles, opening warnings/crowd, gated door and outdoor crowd transfer |
| game-state.js | Authoritative scene, party, active leader, survival rules, scoring, terminal outcome and campaign result |
| actors.js, collision.js, elevation.js | Movement, breadcrumbs, steering, sight, geometry and bridge traversal; bridgeId separates collision/interaction layers |
| humans.js | Independent survivor spawn records, threat memory, bounded escape navigation and conversion |
| pickups.js, life-cycle.js | Eligible pickup consumption, time-based respawn, bodies, ghosts, reanimation and farewell |
| input.js, viewport.js | Keyboard/pointer state and responsive logical dimensions |
| sprites.js, renderer.js | Atlas loading, directional animation/camera, z-order, items/actors/minimap |
| roads.js, world-renderer.js, interior-renderer.js | Connected road surfaces, bridge deck/rails/shadows, cached exterior/interior scenery |
| ui.js, audio.js, audio-assets.js | DOM UI state, file-backed event-driven mixer and configurable asset manifest |
| main.js | Initialize assets and systems, route scenes/menus, update and render loop |

## State and invariants

- `GameState` owns active/safe/dead cats, independent survivor records, enemies, time, pickups, score, bodies and ghosts. Scene transition keeps existing cat objects rather than reconstructing them. `campaignResult` is available only after won/lost and includes level number, outcome, survivors (name/health/stamina), deceased names and score. Not yet a cross-session save.
- Game loop clamps simulation delta to 0.05 seconds; grief and terminal states pause game progression. Reanimation advances during active gameplay/farewell, not while Continue is waiting. Final farewell lasts six seconds. Render is an observer.
- A safe cat cannot be switched to, damaged or consume pickups. Ghosts are visual only; reanimated bodies participate in normal zombie AI. Preserve original elevation on death.
- Perimeter rectangles in level.js participate in the existing static obstacle list and are drawn with material-specific pixel patterns in the cached world and on the minimap. Outbuildings use the house renderer; human routes and exit regions are level data. No invisible barriers or separate NPC-only collision, and no new movement or enemy rules. Perimeter obstacles declare lot or street terrain roles. Permanent property obstacles stay off roadway rectangles; street-only barricades sit within asphalt, separated from lot structures. Regression tests enforce footprints and shadows as well as original vehicle/barricade containment.
- Bridge mouth / rail geometry, collision, renderer and navigation must agree. Same-layer interaction guards prevent attacks/collection/sight across deck; keep deck occlusion and ramp foreground rails distinct. Don't infer collision from faded artwork.
- Motion and animation are separated; undead cats and unalerted human zombies use arrival-aware steering, committed detours, orientation hysteresis and distance-based walk phase to avoid jitter. Alerted human zombies retain their existing chase steering and phase updates, with pending patrol detours cleared. Keep bounded random placement with fallback for health respawn.
- Generic human zombie visual identities are deterministic from the initial street spawn index or opening ID. A carried zombie keeps the same appearance without changing its simulation state or random-number use. Human atlases are optional at runtime, independently validated at 256×256, and sliced into 64×64 frames using the existing direction and phase. Missing art draws the legacy silhouette; the six cat atlases remain mandatory. Existing y-depth/bridge layering is unchanged.
- Survivor records use living/escaped/injured/turning/turned states; terminal records do not render. Advance only in active outdoor ticks, snapshot transformations before the enemy iteration, append converted hostiles after it. Zombie selection considers currently eligible living cats then humans, preserving exact ties by stable iteration; each attacker rechecks eligibility. Human damage is dispatched through a callback supplied by GameState, avoiding a circular import. Disabled survivor fixture mode is available for cat-only regressions. Human movement uses existing static surfaces, with bounded waypoint detours and threat memory. Retreat detours activate only for close danger (50 px); the full detection radius still triggers fleeing. Physical human records participate in health respawn clearance, never in collection. No human pickups. Dynamic contact is opt-in in surfaceStep/moveActor/steer: GameState supplies eligible living humans to cat movement and active cats to human movement, never to zombie steering or sight. Swept same-layer radius checks prevent crossing, allow separating pre-existing overlaps, and do not displace blockers. Ramp transitions check destination elevation. Nearby contact permits shorter steering probes in tight passages; a statically reachable later survivor waypoint may bypass an occupied intermediate waypoint. Cat–cat and human–human movement remain unchanged.
- Survivor art has 4×4 sheets plus 2×4 transition sheets, exact 64×64 cells and the same foot anchor/depth passes. Validate each optional sheet independently; wrong/missing art uses suitable living identity frame or neutral state marker, and converted enemies retain generic silhouette fallback.
- Preserve per-cat identity and atlas row/column contract. Audio manifest key, source filename, group, gain, loop and usage must remain aligned; audio events fire on transitions rather than each frame. General alerted state is used for visual markers and separate alertedCat metadata gates the existing audible danger cue. Legacy cat-only fixtures without metadata retain their prior alert semantics.

## Build and verification

```sh
npm test       # rebuild standalone, then execute Node test suites
npm run build  # creates dist/ash-and-mochi-level-1-v0.10.0.html
npm run serve  # local modular version, http://127.0.0.1:8080
```

scripts/build.mjs embeds the manifest's audio and configured sprites as data URIs and concatenates the explicit ordered modules into a single IIFE after stripping simple named imports/exports; it checks JavaScript syntax. Add any new module to its order and avoid unsupported syntax patterns. Runtime paths remain relative. The standalone build embeds all eight human zombie PNGs and sixteen survivor PNGs in addition to the six cat atlases; missing or wrong-sized human PNG files fail the build. The artifact name is derived from package.json; the build rejects an out-of-sync HTML title marker. Tests also check the current version headings and artifact path. Historical release log entries are unchanged. The generated dist and private planning files are ignored; distribute only intended builds/assets. The existing audio generator is historical tooling; use authorized replacement audio assets and maintain the audio manifest instead of generating new sounds through code.

| Test suite | Focus |
|---|---|
| game.test.js | movement/companion, combat, geometry, score, reset, survival route |
| life-viewport.test.js | death/continue, ghosts, safe lockout, reanimation, undead movement, viewport |
| elevation-pickups.test.js | layer transitions, targeting, ramp access, health eligibility/respawn |
| roads-audio.test.js | road joins, ramp foreground rails/shadows and sound event/mixer behavior |
| story.test.js | opening timing, door gating, carried zombies, state continuity |
| audio-assets.test.js | manifest/files and audio asset contract |
| input.test.js | keyboard/pointer and touch event behavior |
| standalone.test.js | compiled bootstrap/loop smoke tests, exact embedded atlas and audio manifest counts, version-marker agreement |
| human-zombies.test.js | variant/frame selection, asset-failure isolation, simulation parity and draw order |
| survivors.test.js | spawn/exit logic, threat response and recovery, timing/pause, identity, fallback, rendering and cat-state parity |
| encounters.test.js | nearest/tie/eligibility, live strikes and conversion, cat-only alert sound, health clearance and full-population routes |
| character-collision.test.js | symmetric living-human/active-cat contact, passage, ramp layers and inactive exclusions |
| perimeter.test.js | terrain separation, visible perimeter and roadblock collision, exit clearance and minimap |

Automated tests/mock canvas/audio verify logic and rendering commands, not real speakers/touch hardware, visual polish or deployed caching. Manually test live desktop and mobile, both bridge routes and both sides of ramp entrances, death/continue and safety, music/cat cues, restart and viewport changes. Track actual results separately from build successes.

## Extension rules

Use modular scene definitions and a consistent transition contract; do not add level-specific state to renderers. Model new actors using explicit states and existing collision rules. Preserve original assets and tests; document and test any deliberate changes to invariants. Keep future-dependent changes behind approved milestones and public documents spoiler-free. Do not duplicate the repository for each level.
