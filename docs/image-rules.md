# Image rules (CGI copy)

Rules for every base image from now on. Agreed with Sam, 14 Dec 2026.

## Model

- Base content and references: **Nano Banana 2** (Runware `google:4@3`). Not Flux Klein: it glitches eyes and
  hands and frames people in awkward positions. Flux Klein is only acceptable for cheap live per-player swaps.

## References (art/cgi/refs)

- One portrait per character: face and upper two thirds, plain clothes, plain grey backdrop. No multi-view
  sheets, no expression grids.
- Approved picks (from art/cgi/refs2): Alicia B, Nia A, Rose B, Daniel B, Theo A, Kai B, Gwen A, Connor A,
  Maya A, young Maya B.
- Locations are fully realised places (real materials and colour). Nothing in an environment is clay.

## Clay

- The only clay or plaster in any image is the outfit on the character being restyled during a date.
  Environments, characters and everything else are fully realised.

## Prompt order

1. First the shot: framing and camera, the action, who is in frame and what they wear.
2. Then the place, time and light, then tone and style.
3. Last, the references: which image is which character or place, and what to take from each.

## No conflicts

- Never ask for something the shot contradicts. If a person faces away, the reference note says to match
  their hair, build and skin tone only, and that their face is not visible. Never "keep the face exactly"
  for someone whose face isn't in the shot.
- A location reference gives the place (architecture, materials, colours), not the camera: the shot's own
  framing wins, and the prompt says so.
- Only mention aurora where the scene has the storm.

## Phases (Dec 2026)

1. The opening (OP00) up to the split, Alicia only, from the live studio script and Sam's edited prompts.
   Send for approval.
2. The other avatars (Nia, Rose) and the rest: done Dec 14 with scripts/gen-nb.mjs (shots in scripts/nb-sets.mjs),
   installed with scripts/install-nb.mjs. Nia and Rose versions are edits of the picked Alicia take, so each
   shot is the same picture with only her changed. Date shots ship with the default date look; the PLATE.*
   versions (only the restyled character's outfit in clay) are for the live swaps.
3. To be agreed (next: move the live look, reveal and swap renders to Nano Banana 2 using the plates).

## Picks

art/cgi/v4/picks.json names the take used when a shot has several (default take 1).
