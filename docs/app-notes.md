# App and studio notes from Sam (Dec 14, 2026)

Saved as given, so nothing is lost. Status is tracked at the end.

## Image pipeline in the app

- Use the Nano Banana 2 images (the base scenes) as the base and as reference images.
- Flux builds the base images for the clothing pieces.
- To put the chosen clothes on the character in a date scene (her or him, depending on the date), combine the
  Nano Banana base scene with the Flux outfit items, using Flux. Change only that character's clothes.
  Regenerate live for the player, as cheaply as possible.
- Don't show this to the player. After they pick their outfit in the design view, show a pulsing, fading,
  glowing, nebulous, moving gradient with the text "Getting your date ready" pulsing in the centre of the
  screen until the date images are ready.

## Design mode (styling)

- The picture updates as you go: pick a dress and the model reloads in that dress, with nothing else in the
  picture changing (earlier versions lost the background, for example). Flux is fine, as long as it doesn't
  remove other parts of the picture: replicate the picture exactly with only that one piece changed.
- When you hit Done, show the final version, on the same background the design was in.
- When you pick an item for a slot, the slot drawer slides down, dissolves and closes on its own. It can be
  opened again, but it doesn't stay open, because it blocks the view of the design.
- A loading bar at the bottom: glowing, pulsing, fading in and out, to show that the new version is being made.

## Gacha pulls

- No spinning CD. Instead: a flaring, pulsing light background, with the designs in a designer-looking box in
  the centre, labelled "Free gift" (or "New design" when it isn't a free gift) and "Tap to reveal".
- Tapping it: an explosion of light and colour, then the designs you got, the memories and the rest.

## Other UI

- The volume-off icon (an ugly Windows 95 style speaker): replace it with a simple, stylish white line speaker
  with a slash through it.
- Every "pick her look" style text goes at the bottom of the screen, never the top (at the top it cuts off her
  head). On the design page it fades out when the date pop-up comes up.
- Hub icons are still plain emoji (her, wardrobe...): make a new set of white icons in simple glowing,
  almost hand-drawn lines: minimal, ethereal, fitting the Flare look. Made cheaply with Flux or another cheap
  model.
- The name box: no "Alicia" pre-filled; it starts blank. Left empty, the name is Alicia. It only accepts a
  simple woman's name: swears, men's names, words, brand names and so on get "Please choose a different name."
  Three suggestion pills under the box (Alicia, Nia and one more) for players who want a ready name.
- Remove the opening's placeholder text ("this is a placeholder, the cinematic will come in..."). The game
  keeps this visual novel style for the foreseeable future.

## Studio

- Script edits auto-save but no longer go live in the app on their own. A Deploy button pinned to the bottom
  right of the script page puts the saved script live.
