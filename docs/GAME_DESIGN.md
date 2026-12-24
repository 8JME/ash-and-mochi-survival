# Game design — implemented baseline v0.10.0

This public document describes the current playable game, not unreleased narrative. For run instructions and history see [README](../README.md); for implementation see [architecture](ARCHITECTURE.md).

## Experience

Original single-player, top-down pixel-art adventure. Two domestic cats escape a fictional modern suburban zombie outbreak toward a marked safe house. The core challenge is movement, avoiding danger, conserving stamina, and looking after the other cat. The player may succeed with one or both cats; both deaths end the run. No combat weapons, equipment system or later levels exist in this baseline.

## Characters and visual contract

| Cat | Design | Readability |
|---|---|---|
| Ash (male) | Larger, athletic lean charcoal-gray/white tuxedo, white chest/legs, pink nose, olive-green eyes | Never gaunt; retain distinctive tuxedo markings |
| Mochi (female) | Smaller compact lynx-point Siamese, warm gray-beige coat, white chest/paws, striped tail, blue eyes | Keep distinct silhouette and face |

Use approved original transparent PNG assets, four cardinal directions (south, west, east, north), four-frame walk plus idle/sprint atlas (idle in column 0), dedicated undead walk art. Camera is elevated top-down, muted hard-edged pixel art. No scaled smoothing. Environment scenery uses code-drawn placeholder art; generic human zombies now use eight original four-direction walking variants in the local working build (legacy silhouette fallback if art is unavailable). Visual identities are stable across the opening crowd transfer and restart. Existing cats, animation timing, movement, collision and threat rules are unchanged; preserve readable sidewalks, road continuity and collision boundaries.

## Current play loop

1. Title/menu: start or play menu music, adjust audio; simulation paused until start.
2. Home opening: fictional interior, explore without combat. Siren/knocking warning after 1.2 simulation seconds, backyard zombies progressively arrive (maximum eight); front exit highlighted at five seconds. Both cats must reach qualifying door proximity/visibility. The player may remain inside.
3. Neighborhood: transition preserves cat state/score/control and carries exactly the backyard zombies that appeared, in addition to eight normal outdoor zombies. Navigate the 1728×960 map, avoid threats, collect useful items, find the safe zone.
4. Safe house: each arriving cat becomes immune and non-controllable. Remaining active cat becomes the leader. Both safe wins immediately; one safe and the other deceased wins after farewell; both deceased loses after joint farewell. Restart resets the run.

Controls: WASD/arrow keys, Shift sprint, Tab or Switch cat, R/restart, mobile touch equivalents. Expand/Fit changes responsive viewport; main menu resets. The companion follows breadcrumbs and routes across bridge ramps; diagonal movement normalized. HUD, minimap, objective, health and stamina should remain legible. Touch controls suppress unwanted selection/callout without disabling normal page text selection.

## Threats and resources

- Human-like zombies and undead cats patrol and pursue the nearest visible same-elevation active cat or living human (cat wins exact distance ties); line of sight, contact damage/cooldown and obstacle steering apply. Unalerted human zombies approach moving patrol destinations without overshooting; their artwork maintains stable facing and animates with actual displacement. Existing alerted pursuit behavior remains unchanged.
- 100 maximum health; sprint drains stamina, normal movement/rest restores it. Fish treats and green score items grant 100 points. First aid gives up to 35 HP, never collected by full-health or safe/dead cats. When consumed, returns after 30 seconds of active gameplay, randomized to another valid ground location (not a solid obstacle, under an occluding deck, inside safety, overlapping actors/items or too near its prior spot). Pink minimap marker indicates available aid. Initial location restored on restart.
- Neighborhood obstacle design for subsequent refinements: buildings, permanent property walls and fences stay within grass/lot areas. Separate street-specific roadblocks (brick, wire, vehicles or barricades) occupy only the street, visually disconnected from property boundaries; do not create a continuous wall over streets, housing and grass. The outdoor layout has been reviewed and corrected against this rule; detached upper-west brick/wire, lower-west and eastern roadblocks stay on asphalt and permanent boundaries stop at lot edges.
- Bridge: northern/southern ramp mouths access elevated north–south road, rail sides solid and visually marked. East–west street remains walkable at ground level beneath the deck; fade deck when a living cat is underneath. Ground and upper actors cannot attack or collect across height layers. Ramps must be visibly gated without blocking open mouths.

## Human survivors (Stage B.5 accepted)

Four independent living humans appear only after leaving the home, two near the early route and two farther east. Each has its own original visual identity and one of two ground-layer escape destinations. Asymmetric brick walls, fences, road blockage and small perimeter outbuildings close former direct road exits; westbound survivors detour around the home to an opening on grass north of the standalone street barrier and eastbound survivors detour between buildings toward the lower road. Both exits remain physically reachable and separate from the cats' safe house. Preserve the original bridge and cat routes. Humans move cautiously toward an exit or flee visible same-elevation enemies, with short threat memory and stable animation. Living humans and active cats mutually block movement on the same elevation, without pushing or contact damage; the player and companion navigate around survivors, and survivors route around both cats. Other actor pairs and inactive states retain prior movement behavior. Humans cannot join, collect for or alter the cats' safety, scores or outcome. Escaped humans disappear from the scene; no escort objective.

Current human-only tuning: 36 HP, 36 px/s cautious walk, 60 px/s fleeing (reduced from 76 after playtest), 150 px threat sight, 1.5 active seconds threat memory. Close-range evasive detours are used within 50 px; distant danger still triggers fleeing. Actual zombie hits use the existing damage/cooldown. Nonfatal hits briefly flash the sprite; incapacitated humans become ineligible immediately. Independent damage/lifecycle: 0–2 active seconds injured, 2–5 turning, then a hostile human zombie retaining identity, position and elevation. No human ghost or loss prompt. Humans freeze during grief, farewell and terminal states. Live human targeting and conversions are enabled; no scripted transformations or guaranteed deaths. Eligible living humans can escape, be injured nonfatally or be incapacitated and convert. Escaped/turned records do not render or block health respawns; physical living/injured/turning humans affect health spawn clearance, and living humans additionally participate in the mutual cat contact rule. Native-device encounter balance remains to be evaluated.

## Death and survival rules

At death, named prompt offers continuation with the remaining active cat. Game time pauses while the prompt is open; only continuing starts/resumes the five-second physical body reanimation timer (survivor has 1.5 seconds of grace). A separate intangible ghost follows the survivor; it does not collide, fight, collect or influence threat AI. The physical body becomes a hostile cat zombie on its existing elevation, using a dedicated sprite and stable directional motion. When remaining cats reach terminal outcomes, the spirits gather at the safe cat or final death location and depart in a six-second farewell. No automatic physical revival. The outcome retains survivors' health/stamina, deceased identities and score for later development.

## Sound and presentation

Title and Level 1 background tracks supplied by the user; separate ambient/effect/meow files and a replaceable audio manifest. Give the actual collector its distinct treat or power-up meow. Respect browser gesture requirements, mute and master/music/effects/voice sliders. General visual alerts show human or cat pursuit; existing audible danger and hurt cues are cat-directed only. Existing sounds may be replaced with authorized files without rewriting game logic. Game remains playable without sound.

## Baseline verification

The v0.9.1 patch extends ramp rails and casts tapered side shadows to reveal intended solid supports; title version label identifies the build. User reported earlier deployed desktop and mobile playability and opening playability. Separate actual-device ramp confirmation remains outstanding; automated tests are complementary, not proof of physical mobile, sound or visual quality. The owner passed the final Stage B.5 neighborhood visual retest on 2026-12-24; the accepted checkpoint is labeled v0.10.0 locally (no published-release claim), following earlier human-zombie and survivor visual checkpoints. Stage B.6 full regression, mobile/touch, audio and comparative performance checks remain outstanding. No future scene authorized or implemented. Other known limitations: placeholder environments, local companion pathfinding, encounter balance subject to continued playtesting; no later scenes or persistent campaign save beyond the result object.
