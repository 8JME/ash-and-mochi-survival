# Ash & Mochi: Escape the Neighborhood

An original, top-down 2D browser survival adventure in which two domestic cats must escape a modern suburban zombie outbreak together. It is being built incrementally, with a playable version at each major development milestone.

## Current release: v0.9.1 — Visible overpass ramp boundaries

### Play

Open **dist/ash-and-mochi-level-1-v0.9.1.html** directly in a desktop browser. All six animated character PNGs, 17 active audio clips, scripts, and styles are embedded. Nothing needs to be installed; no internet connection is required. The start screen pauses all gameplay. Select Play title music to hear the menu track; Start Level 1 transitions to the gameplay soundtrack. Main menu returns to the title screen.

| Control | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| Shift (hold) | Sprint while stamina permits |
| Tab / Switch cat button | Switch controlled cat |
| R / Restart | Start over |
| Touch controls | Move / sprint on smaller screens |
| Main menu | Return to title screen and reset the run |
| Expand / Fit screen | Switch between standard responsive view and expanded game view |
| Continue as remaining cat | Resume a run following the loss of a companion |
| Sound on/off, volume sliders | Toggle audio and adjust master, music, effects, and voice levels |

Level 1 begins inside a fictional house. Explore, listen for a distant siren and knocking, watch the backyard crowd gather, then bring both cats to the marked front door. The neighborhood begins once they escape together. The other cat follows automatically, including around corners through recent leader positions. Try to keep both cats alive and reach the marked safe-zone entrance. A cat that reaches safety is permanently locked and immune for this level; the remaining active cat becomes the only controllable character. If one cat dies, the player may continue with the survivor. Gameplay and the corpse reanimation timer freeze while the loss dialog is open; the five-second countdown begins when Continue is selected. If neither survives, the run ends only after their joint farewell. Zombies patrol, pursue visible cats and cause contact damage. Gold fish-shaped treats and green collectibles add 100 survival points; first aid restores up to 35 HP and can only be collected by an active cat below 100 HP. After collection it respawns at a new randomized, unobstructed ground location after 30 seconds of gameplay; a pink minimap marker shows its location. Each cat has a separate treat meow and other power-up meow, attributed to the actual collector. A southern overpass carries a raised north–south road across the east–west surface street. Enter the north or south ramp along the north–south road to walk on the deck. The east–west street still passes underneath; the deck fades while a ground-level cat is underneath. Elevated and ground actors cannot strike or collect across layers. Audio begins after the first input gesture, with adjustable volume. This release includes no weapons or alien drops yet.

## Development

Requirements: Node.js 22 or newer. No npm packages or installation step are required.

```sh
npm test
npm run build
npm run serve
```

Open http://127.0.0.1:8080 for the native modular source version. Stop the server with Ctrl+C. Use the standalone build for sharing or offline play. Edit source files, not the generated dist file. Rebuild after changes.

## Project organization

| Path | Responsibility |
| --- | --- |
| index.html / styles.css | Accessible game shell, HUD, controls |
| src/config.js | Dimensions and shared gameplay constants |
| src/level.js | Fictional map geometry, locations, pickups and spawns |
| src/collision.js | Geometry, wall sliding, surface collision, line of sight and obstacle steering |
| src/elevation.js | Bridge ramps, entry/exit rules and cross-layer companion routing |
| src/pickups.js | Pickup eligibility, 30-second health cooldown and safe randomized respawn |
| src/actors.js | Cat movement, companion behavior, zombie AI |
| src/game-state.js | Rules, scoring, health, character lockout, scene transitions, win/loss and campaign result |
| src/interiors.js | Reusable interior collision geometry and furnishings |
| src/story.js | Home opening events, crowd progression and exit condition |
| src/interior-renderer.js | Home pixel-art rendering and front-door marker |
| src/life-cycle.js | Death bodies, spirit following, reanimation and farewell sequencing |
| src/viewport.js | Responsive logical viewport sizing |
| src/input.js | Keyboard and touch input |
| src/sprites.js | Asset loading, atlas slicing, frame selection |
| src/roads.js | Connected road rendering, intersection markings, overpass base and deck layering |
| src/audio.js | File-backed Web Audio mixer, event detection, volume buses and mute |
| src/audio-assets.js | Replaceable audio filename/group/gain/loop manifest |
| assets/audio/ | Original procedural WAV soundtrack, meows, ambience and effects; replacement guide |
| scripts/generate-audio.mjs | Deterministic generator (preserves existing files by default) |
| src/world-renderer.js | Procedural environment art cached to a canvas |
| src/renderer.js | Scrolling camera, actors, items, minimap |
| src/ui.js | DOM feedback, HUD and end screen |
| src/main.js | Bootstrap and game loop |
| assets/cats/ | Original approved art, four living and two undead animation atlases |
| tests/ | Deterministic gameplay, roads, audio and standalone regression tests |
| scripts/build.mjs | Dependency-free standalone build |
| scripts/serve.mjs | Local development server |
| docs/LOCAL_LLM_HANDOFF.md | Local-only independent implementation brief; excluded from Git and public hosting |
| dist/ | Generated standalone builds |

## Design and asset contract

- Ash is a healthy, athletic charcoal-gray tuxedo cat with white legs/chest, pink nose and olive-green eyes. Larger than Mochi, never gaunt.
- Mochi is a slightly smaller lynx-point Siamese with warm gray-beige fur, white paws/chest, ringed tail and blue eyes.
- Camera: elevated top-down; hard-edged muted 16-bit-inspired pixel art.
- Atlas grid: 4 columns × 4 rows. Rows are south, west, east, north in that order. Walking atlas columns 0–3 are loop frames. Idle/sprint atlas column 0 is idle and columns 1–3 are sprint frames.
- Transparent PNG source art is retained without destructive changes. The renderer normalizes cells to 64×64 pixels for display.
- Human-like zombies and environment scenery are temporary code-drawn assets; replace them with consistent original sprite and tile art in a later stage.

## Validation and known limitations

- Node tests cover geometry, movement, stamina, switching, the companion, line-of-sight, zombie damage cooldown, pickups, atlas frame selection, victory/defeat, reset and a representative successful route with enemies active.
- The user confirmed v0.1 was operational and passable, and v0.2.0 was playable. User reported improved v0.3 visuals. Actual v0.6 mobile/desktop visual, story sequence, and audible browser playtesting remain required, including the MP3 transition and loop behavior. The audio graph has been tested against a mock Web Audio API, not speakers. The current cat voices are synthesized approximations, not real recordings.
- Overpass elevation is currently ground-only gameplay: the deck is overhead scenery, while its ramps and piers are solid. Full two-height navigation can be developed later.
- Generated sprites remain draft atlases; there may be minor edge artifacts, nonuniform pose centering or animation jitter.
- Companion steering is local and breadcrumb-based, not a full pathfinding system. Tight obstacle arrangements and unusual movement patterns may need further work.
- The map art and enemy silhouettes are placeholders. Layout, balance and routes are preliminary.
- The build script intentionally supports this project's simple named-import/export module convention, not arbitrary JavaScript module syntax.

## Roadmap

- [x] Character likeness and proportions
- [x] Walking, idle and sprint animation drafts
- [x] Standalone movement sandbox
- [x] First Level 1 scrolling neighborhood and safe-house rules
- [x] Basic zombie patrol/pursuit/damage and health/stamina/pickups
- [x] Connected ground intersections, traversable underpass and visual elevation
- [x] Ambient sound and gameplay effects with mute and volume
- [x] Original looping soundtrack, separate treat/power-up voices, replaceable audio files
- [x] Title/start screen, separate user-supplied title and Level 1 music
- [x] Responsive viewport, expanded mode, and phone touch controls
- [x] Named death prompts, survivor continuation, nonphysical spirits, hostile reanimation, safe-house lockout and farewell
- [ ] Environment and zombie artwork polish
- [ ] Improve navigation, animation consistency, difficulty and playtesting
- [ ] Alien supply pod, spacecraft and power-up milestones
- [ ] Harness-mounted fictional blaster, support drone, inventory and equipment
- [ ] Level 1 completion polish; final independent LLM implementation prompt and comparison rubric

## Development log (append-only)

### 2026-12-21 — Character art and v0.1 movement sandbox

- Initial 16-bit-inspired four-direction concept sheet created, then refined from photographs.
- Approved character relationship: Ash is larger, healthy and lean; Mochi is smaller and compact.
- Two four-direction four-frame walk atlases and two four-direction idle/three-frame sprint atlases created.
- Standalone Canvas movement sandbox provided with keyboard controls, sprinting, character switching, companion following and collision.
- User confirmed the prototype was operational and passable. Preserve the original sandbox as a baseline.
- Established creative direction: mysterious original alien hunter civilization supplies advanced gear via score-based drops. No existing franchise-specific ships or characters are to be copied.

### 2026-12-21 — v0.2.0 modular source and first Level 1

- Preserved the original v0.1 HTML separately.
- Refactored into documented, focused ES modules and a dependency-free offline build script.
- Created a 1728×960 fictional suburban map with scrolling camera, houses, roads, abandoned vehicles, barriers, minimap and safe zone.
- Added zombie patrol, sight-based pursuit, contact damage, stamina, health/point pickups, companion breadcrumb following and two-cat victory/failure.
- Added game tests and a deterministic success-route regression. Corrected a line-of-sight sampling defect exposed by tests.
- Started the cumulative independent local-LLM handoff brief. It describes behavior and assets, not our implementation code.
- Next milestone: visual playtesting, original enemy/environment art, then equipment and alien supply drops.
- Added a standalone bootstrap/frame-loop smoke test using a fake DOM and canvas. The test command rebuilds before running smoke and game-logic tests; this is not a substitute for live browser visual testing.

### 2026-12-21 — v0.3.0 connected roads, overpass and audio

- Preserved v0.2.0 as a previously playable baseline; user reported overlapping street graphics.
- Separated road rendering into a dedicated geometry/layering module. Ground-level junctions render unified asphalt, curbs and lane marks that stop at intersections.
- Added a southern overpass with overhead foreground deck, rails, support shadows and solid ramp/pier collision. The east–west ground road remains traversable beneath it; the deck becomes translucent when a cat is underneath. Raised deck travel has not been implemented.
- Added a dependency-free Web Audio module with quiet wind/drone ambience, walk/sprint pawfalls, pickup, healing, damage, enemy alert, switching and end-state effects. Audio starts after the first input gesture and includes mute/volume controls.
- Added seven regression tests for intersections, traversal, foreground fade, sound events, audio timing and mocked audio graph; 17 tests passed.
- Continued the independent handoff brief. The new visual and audible behavior must be confirmed through user playtesting.

### 2026-12-21 — v0.4.0 soundtrack and replaceable audio assets

- Preserved v0.3.0 build and archive as prior milestones.
- Composed a 48-second original dark ambient electronic loop, four distinct synthetic cat meows, wind and nine gameplay sound effects as 15 standalone WAV assets.
- Added a central audio manifest and generator that preserves existing files by default. WAV, MP3, OGG, M4A, AAC and FLAC paths are supported by the standalone builder; actual codec playback depends on the browser.
- Added distinct gold treat pickups (same 100-point award as green tokens) and recorded the actual collecting cat in game state, ensuring companion collections use the correct voice.
- Separated music, effects and voice gain buses, plus master volume/mute. Audio playback unlocks via first input.
- Added replacement instructions in assets/audio/README.md and updated the LLM handoff brief; 20 automated tests pass including all four voice assignments and asset validation.
- The WAVs are synthesized placeholders and have not been auditioned in a live browser. User can replace them with their own recordings without modifying game logic.

### 2026-12-21 — v0.5.0 title screen and user-supplied soundtracks

- Added a title/start screen over the actual game scene; simulation pauses until Start Level 1. Returning to Main menu resets the level and switches back to title music.
- Copied the user-supplied Substrate Decay.mp3 (169.584s, stereo 48 kHz) and level1_background_music.mp3 (213.072s, stereo 48 kHz) into assets/audio as title-screen.mp3 and level1-background.mp3. Source files were not altered; copy hashes match their local originals.
- Added scene-specific music loops and crossfade logic. Title music plays only on the title screen; level music and wind ambience play only during gameplay. Playback requires a user gesture due to browser autoplay policies.
- Preserved synthesized v0.4 music as an alternate file. The two imported MP3s are active; no audio trimming or destructive conversion was performed.
- Updated asset manifest, standalone build, audio replacement guide and independent LLM brief. All 20 automated tests pass, including simulated title/menu controls and scene-specific audio playback. Actual audible transition and musical loops still need browser playtesting.

## GitHub Pages deployment

The project is static and uses only relative asset and module paths. Commit the **contents** of the ash-mochi-game folder to the root of a public GitHub repository (including index.html, styles.css, src, assets and .nojekyll). Generated dist files are ignored by .gitignore, so a separate Node server or build is not required for hosting. In repository Settings → Pages select Deploy from a branch, choose main and / (root), then Save. Use the repository URL that Pages displays after publishing. Public repositories are eligible for GitHub Pages on GitHub Free; the site is public. Confirm you have rights to publish the audio and art. Official documentation: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

### 2026-12-21 — v0.6.0 responsive display and new survivor lifecycle

- Added a fluid/resizable canvas viewport that exposes additional map area at larger sizes, plus Expand/Fit screen view. The world dimensions remain fixed.
- Reorganized phone controls into directional pad and large sprint/switch buttons; layout accommodates portrait and landscape orientation. Actual device playtesting remains required.
- Added named loss dialogs and a Continue as surviving cat button. A fallen cat produces a noninteractive ghost and separate physical body. The body reanimates into a hostile cat zombie after five seconds (including time on the pause prompt); the ghost follows the active survivor.
- On one living cat reaching safety after the other dies, display the deceased cat’s farewell and animate the spirit leaving the screen, then complete Level 1. If both die, display a joint farewell and animate both spirits before loss. The death bodies can reanimate while farewells are visible.
- Any cat entering the safe house is locked, stationary and protected; control selects the remaining active cat. If the last active cat dies after the other reached safety, complete the level after farewell with the already-safe survivor.
- Added campaignResult for future levels to carry forward survivors and deceased names, score, health and stamina; Level 2 is not yet implemented.
- Used temporary tinted/rotated versions of the approved cat art for ghosts, fallen bodies and zombie cats. Added responsive and lifecycle automated tests; all 29 passed.
- Added .nojekyll and .gitignore for static GitHub Pages. Preserved older packaged releases and continued the independent local-LLM handoff prompt.

### 2026-12-22 — v0.6.1 survivor continuation fix

- User reported the Continue button did not resume the game. Keep the button label stable across animation frames, enable pointer interaction on the dialog, and dismiss the overlay synchronously when the continuation action succeeds.
- Clear held inputs and restore game focus after continuation. The survivor receives a brief 1.5-second grace period against enemy strikes to allow the player to move away from immediate danger.
- Freeze the game clock and corpse age while awaiting Continue. The fallen cat's physical body reanimates five seconds of gameplay after the click; the independent ghost continues to follow the survivor. When both cats die or the only surviving cat is already safe, the farewell proceeds without a Continue prompt and the body timer continues during that cinematic.
- Regression tests exercise both named buttons and the movement and countdown following each click in the compiled standalone with a simulated DOM, as well as the game-state timing and brief damage grace period. All 30 automated tests pass; live browser confirmation remains pending.

### 2026-12-22 — v0.7.0 zombie cat artwork and farewell polish

- Created two original zombie walk atlases with built-in image generation, editing the corresponding approved living 4×4 walk atlases as references. They preserve each cat's size, coat markings, animation layout and transparency, while adding pale glowing eyes, ragged fur, subtle mossy-gray discoloration and scuffs without graphic gore.
- Added assets/cats/ash-zombie-walk.png and assets/cats/mochi-zombie-walk.png, with 16 frames each (south, west, east, north; four walk frames per row). Load them through the shared asset manifest on both the live modular game and standalone build. Reanimation now displays dedicated art rather than filtering living walk sprites. Ghosts and fallen bodies still use effects on original living art.
- Mochi's farewell to Ash now reads: “Ash, you made it. Carry on for both of us. You can have my treats now, so enjoy every bite. I will always be with you.” Ash's farewell and joint farewell are unchanged. The five-second reanimation timing remains unchanged.
- Image generation prompt for each cat: edit the approved living walk atlas into an undead 4×4 game-ready variant; exact positions/scale/pose, transparent isolated frames, preserve recognizable markings and relative size, pale luminous eyes, subdued mossy gray-green accents, small ragged tufts and scuffs, no gore or missing limbs.
- Static GitHub Pages deployment instructions remain above. No repository has been created or published by this change.
- All 31 automated tests pass, including the new identity-specific sprite lookup, exact farewell copy and the bundled game continuation regression. Both PNGs have transparency and the same 1246×1263 dimensions as their living counterparts. Live visual/mobile playtesting is still required.

### 2026-12-22 — v0.7.1 zombie cat movement polish

- User observed zombie cats appearing to walk in multiple directions at once. Reproduced 265 direction changes in a 10-second, 60-frame-per-second unobstructed patrol: fixed-size movement overshot the nearby moving patrol target. Arrival-aware steering caps each step and obstacle probe to the remaining distance for undead cats only.
- When a detour around an obstacle is needed, commit to its clear heading for up to 0.30 seconds, immediately releasing it if blocked. This reduces repeated side-to-side steering. Human zombies and living-cat steering remain unchanged.
- Separate visible facing from instantaneous steering. Calculate desired facing using actual movement, retain the current orientation near diagonal boundaries (1.25 ratio), require 0.15 seconds of sustained new movement before changing the sprite row, and advance walk frames in proportion to distance rather than wall-clock time. Stopping to strike cancels pending turns/avoidance and freezes walk phase.
- In the same unobstructed simulation, visual turns fell from 265 to 4; in a separate wall scenario, raw turns fell from 132 (arrival fix alone) to 14 with committed avoidance. All 34 automated tests pass, including both cats, wall clearance and strike behavior. Actual browser visual confirmation remains pending.
- No changes to art, farewell dialogue, damage, reanimation, audio or deployment instructions.

### 2026-12-22 — v0.7.2 mobile touch control polish

- User confirmed the public GitHub Pages deployment works on desktop and mobile; tapping mobile controls could select their labels and open native text-action menus.
- Scope standard and WebKit-prefixed user-selection and touch-callout suppression to game buttons, control groups and the game canvas. Suppress native contextmenu, selectstart and dragstart events on these interaction areas, but retain ordinary page/story text selection and normal button click activation.
- Held movement/sprint controls continue using pointer capture and prevent default gestures; ordinary buttons use touch-action manipulation to preserve click behavior. The regression tests cover multi-touch direction/sprint, release/cancel, suppression of native events and unblocked ordinary button clicks.
- All 35 automated tests pass; physical mobile browser confirmation is pending.

### 2026-12-23 — v0.8.0 playable overpass and renewable health pickups

- Added a separate bridge elevation identified by bridgeId. Actors must approach through the north/south ramp entrances; guardrail sides cannot be crossed and ground-level ramp sides/piers are solid. Shortened the southern ramp from 54 to 40 pixels to give the approach enough clearance. The existing east–west underpass remains open.
- Render ground actors below the overhead deck and elevated actors on top; fade the deck only for living ground-level cats underneath. Companion AI routes to a ramp, including moving around the solid side if starting beneath the bridge. Zombie sight/attacks and pickup collection require the same elevation. Fallen bodies and reanimated cats retain their death elevation.
- Existing first-aid item (initial position 963,535) restores up to 35 HP only for active injured cats; a full-health cat cannot consume or reserve it. If both cats overlap the item, an eligible injured cat receives it. Gold fish score treats and green score items are unchanged.
- Each collected first-aid item returns after 30 seconds of active simulation, not wall-clock time during a loss prompt, at a different randomly selected traversable ground location. Spawn validation excludes solid obstacles, bridge deck occlusion, safe zone, previous location vicinity, other pickups and actors. Bounded random sampling with a grid fallback avoids infinite retries. The minimap now marks available health pickups in pink. Restart restores the original spawn.
- All 43 tests passed before the road-art refinement, including both bridge directions, blocked side entry/exit, cross-layer sight/attack/collection, companion routing, reanimated cat elevation, injured-only pickup, repeated random respawns and paused timer. Real desktop/mobile playtesting of this release remains pending.

#### v0.8.0 visual refinement — seamless overpass

- User identified mismatched ramp gradients, asphalt widths and dark horizontal deck end trim. Ground streets, approach ramps and overhead deck now share the same asphalt, curb dimensions and lane-paint palette. World-aligned dash placement clips marks at each segment boundary so the north–south centerline flows continuously.
- Removed the abrupt dark cross-road end cap and retained raised guardrails, side faces, piers, underside shadow, ground-level deck fading and the existing rendering order.
- This is a rendering-only refinement within the pending v0.8.0 release. No collision geometry, elevations, companion behavior or item rules were changed. All 44 automated tests pass, including pixel-command consistency at all four joins and full gameplay regression coverage.

### 2026-12-23 — v0.9.0 phase one: The outbreak

- Preserved the published v0.8.0 baseline (commit d12920e). Start Level 1 now opens an interactive fictional home interior, with a living room, kitchen, bedroom, furniture collision, windows and front door; the previous neighborhood remains unchanged.
- The first warning arrives after 1.2 simulation seconds, with a generated distant-siren/knocking sound; progressively more zombies gather in the backyard. At five seconds, the exit is highlighted and the objective instructs the player to escape. The back wall prevents combat during this short tutorial, and the player may explore indefinitely. No human survivors, weapons or alien intervention are included in this phase.
- The active cat must reach the front-door zone with the companion nearby and visible. The transition carries the existing cat objects, health, stamina, score and selected cat to the original outdoor spawn positions, resets only the local enemy/pickup population and breadcrumb trail. Restart begins at home; Main menu restores the title scene. No changes to neighborhood survival, bridge, health or farewell rules.
- Added a replaceable home-warning.wav (original procedural cue; no external downloads), generated by the existing audio script without overwriting supplied tracks. The standalone and modular build include the same assets.
- Added a separate interior geometry module, renderer and opening story module; the renderer caches scene backdrops and recalculates the camera viewport when switching levels.
- Future roadmap: human survivors and transformations, a playable safe-house interlude, improvised equipment and a larger horde in Level 2, followed by an original extraterrestrial warrior civilization's technology drop. If one cat was lost, a later story reward may reveal its recovered, healed physical body. Companion or memory hints are an optional future enhancement. No alien recovery or hints mechanic implemented yet.
- All 48 automated tests pass, including both lead-cat transitions, health/stamina preservation, door gating, sound event, reset and compiled browser-UI regression. Live desktop and mobile visual/audio playtesting remains pending.

#### v0.9.0 continuity and overpass collision refinement

- User confirmed the opening plays well but noted the backyard crowd vanished when the cats left the house. Transfer every zombie actually spawned in the opening to a distinct, clear backyard location behind the exterior home; preserve its opening ID and approximate relative placement. The original eight street zombies remain. An early escape carries fewer crowd zombies; waiting for all eight yields sixteen total. Restart clears the crowd.
- Corrected the invisible radius-expanded collision at the two ramp mouths. Elevation transitions now occur at the actual road seams; the open end of each ramp does not block ground movement just outside the entrance. Raised collision spans the visible asphalt width, while ramp sides, piers, deck rail limits and independent ground/upper interaction rules remain.
- All 51 automated tests pass, including early/late exact crowd continuity, distinct spawn placement, both visible asphalt edges, lateral approach movement, and a complete survival route with sixteen active zombies. Physical browser verification of the two reported issues is pending.

### 2026-12-23 — v0.9.1 visible overpass ramp boundaries

- User screenshot showed the approach ramps still felt like invisible barriers when walking toward their sides. Those are the intended solid raised side supports, but the seamless road visual refinement had left them without visible retaining walls.
- Extended the central deck's continuous guardrails along both ramps and added tapering side faces, leaving the asphalt, lane markings and entrance mouths completely open. Ground actors can move immediately outside either opening but cannot enter through solid ramp sides; the underpass still functions identically.
- No changes to collision geometry or other gameplay rules in this patch. Rendering regression checks every row of the ramp and deck rails and ensures both asphalt edges remain uninterrupted. All 52 automated tests pass; user visual confirmation remains pending.

#### v0.9.1 follow-up — unmistakable ramp sides

- Follow-up screenshot still showed only the central deck rails. The repository was still on v0.9.0, with the prior ramp-art changes uncommitted. Added a visible v0.9.1 title-screen label to make it easy to identify the updated build.
- Strengthened the sloped retaining faces and added a clearly visible cast shadow on **both sides** of each ramp, extending all the way to the open mouths. The ramp rails now draw in the foreground every frame and stay opaque when the central deck fades, while the road surface and lane markings remain seamless.
- No collision behavior changed. The shadow and foreground rail regression brings the total to 53 passing tests. Check the title version and actual ramp artwork in the browser before deployment.
