# Ash & Mochi — project instructions

## Scope and startup

- Work in this repository, the authoritative implementation. Do not use historical ZIPs, generated standalone HTML, or a second code copy as source.
- At the start of each task read this file, README.md, docs/GAME_DESIGN.md and docs/ARCHITECTURE.md. When locally available, read docs/STORY_BIBLE.md and docs/ROADMAP.md for continuity before proposing narrative or level changes. Read docs/ART_DIRECTION.md and its referenced concept art before any character art, animation, or rendering changes. Inspect the relevant code and tests; run `git status -sb` and check package.json before editing. If private files or current source are unavailable, say so rather than inventing continuity.
- Follow the user's latest approved decisions; distinguish implemented, approved direction, proposed, deferred and rejected ideas. Ask before resolving consequential ambiguities, changing story canon, introducing a dependency or breaking compatibility.
- One shared repository, separate conversations by milestone/level. Headquarters chat owns important creative/architecture decisions; implementation chats own production artwork, code and tests. Record decisions in shared docs and re-read them before starting relevant work. Do not start concurrent changes in overlapping files without coordination. Recheck working-tree changes before editing; never revert user work.

## Engineering

- Keep browser game modular, readable, dependency-light and usable on GitHub Pages without a backend. Separate simulation, input, collision, AI, animation, rendering, UI, audio and level data. Refactor only as needed; comment non-obvious invariants and rationale.
- Preserve existing playable functionality, original approved cat assets and supplied audio. Ash remains larger and lean but healthy; Mochi remains smaller. Maintain top-down pixel-art style, responsive desktop/mobile controls, accessible labels and sharp pixel rendering. Do not introduce unrelated visual changes.
- Preserve current two-level bridge, companion routing, safe-cat lockout, named Continue prompt, paused reanimation timer, ghost/body distinction, farewell and injured-only renewable health behavior unless explicitly changed. Add regression tests for both characters, both directions, edge cases, and scene transitions.
- Keep replacement sound files centralized in the manifest. Use only authorized existing audio assets or approved original assets; don't recreate protected music or franchise designs. New music/SFX must use the appropriate approved generation workflow, not ad hoc synthesis. Preserve user-provided tracks.
- Edit source, not dist. Build script explicitly orders the ES modules; update it if adding modules. Ensure both modular and standalone modes work, including relative paths on GitHub Pages.

## Definition of done

1. For substantial changes, write a short plan, dependencies, affected modules and acceptance criteria first; refine against current design, edge cases and privacy. Keep user informed with concrete progress.
2. Make focused changes and meaningful deterministic regression tests. Run `npm test` (builds standalone first); verify `npm run build` if separately necessary. Check modular browser and standalone, desktop and touch/manual checks as relevant. Report actual results, limits and untested behaviors.
3. Update README.md cumulatively, including release history and current limitations; update public design and architecture when behavior changes. Update local roadmap, story bible and independent handoff when relevant. Do not overwrite prior decisions without recording what superseded them.
4. Keep version markers aligned (package, title, build output, docs, associated tests). Do not bump for documentation-only work unless requested.
5. Review git diff and status, and ensure no ignored/private file enters Git, a release bundle, a public site or a shared prompt. Never force-add private files. Never commit, push, publish, rewrite Git history or perform destructive operations without explicit user authorization.
6. State what changed, tests run, known risks, any unapproved design decisions, and the next suggested checkpoint. For deployment, provide focused commands only when requested; verify the actual published version separately.

## Private working records (local only)

`docs/STORY_BIBLE.md`, `docs/ROADMAP.md`, `docs/PROJECT_SETUP_CHECKLIST.md`, `docs/LOCAL_LLM_HANDOFF.md`, `docs/ART_DIRECTION.md` and `docs/art-concepts/` are ignored by Git. Read them locally as appropriate, never publish them or their private content in public README, code, build artifacts, issue text or commit messages. The handoff is a behavior-and-assets-only benchmark brief, not a copy of our implementation. A Git ignore is not a security boundary: check previously tracked files and sharing destinations. Keep private backups separately.

## Starting a new chat

Use the linked local repository as the working folder. Read AGENTS.md and the current docs, inspect actual status, summarize the current milestone and relevant acceptance criteria, then propose the next bounded task before touching code. For standard ChatGPT cloud project instructions, this same short startup direction can be pasted into its Instructions field; local files remain the source of truth.
