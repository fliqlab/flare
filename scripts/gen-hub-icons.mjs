// Makes the hub icons (white glowing hand-drawn line art) with Flux Klein, two takes each, into the current
// folder. The picked takes were cropped and turned to white-on-transparent webp in public/icons/hub-*.webp.
// Usage: NODE_USE_ENV_PROXY=1 node scripts/gen-hub-icons.mjs
import { writeFileSync } from 'node:fs';
const STYLE = 'A single minimalist icon, drawn with a few thin, delicate, slightly hand-drawn white lines that glow softly, like light painted with a fine pen: ethereal, elegant, airy, a faint soft white glow around the strokes, with one or two tiny star sparkles. Pure flat black background. The icon is centred and small in the frame with lots of empty black space around it. Line art only, no fill, no colour, no shading, no text, no letters, no frame, no border.';
const ICONS = {
  wardrobe: 'The icon: a simple dress on a clothes hanger.',
  memories: 'The icon: two small instant photographs pinned at an angle, one overlapping the other, with a tiny heart on one.',
  stability: 'The icon: an hourglass with a few grains of light falling.',
  redecorate: 'The icon: a paintbrush crossing a small artist palette.',
  you: 'The icon: an oval hand mirror with a tiny sparkle in the glass.',
  store: 'The icon: a faceted gemstone diamond.',
};
const go = async (name, k) => {
  const res = await fetch('https://api.runware.ai/v1', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer x' }, body: JSON.stringify([{ taskType: 'imageInference', taskUUID: crypto.randomUUID(), model: 'bfl:flux@3-image-klein', width: 512, height: 512, numberResults: 1, outputFormat: 'PNG', includeCost: true, seed: 1000 + k * 77, positivePrompt: `${ICONS[name]} ${STYLE}` }]) });
  const j = await res.json(); if (j.errors) { console.log(name, k, JSON.stringify(j.errors).slice(0, 200)); return 0; }
  writeFileSync(`${name}.${k}.png`, Buffer.from(await (await fetch(j.data[0].imageURL)).arrayBuffer()));
  return j.data[0].cost;
};
const costs = await Promise.all(Object.keys(ICONS).flatMap((n) => [1, 2].map((k) => go(n, k))));
console.log('cost', costs.reduce((a, b) => a + b, 0));
