// Writes the studio's live edits into the repo: replaced images into the media folders (and the raw art,
// live plates and recipes), edited lines into the story JSON. Edits stay live in the worker as well, so
// baking twice is harmless.
// Usage: node --experimental-strip-types scripts/bake-studio.mjs [--variant cgi|photo]
import { readFile, writeFile, access, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { collectLines, applyLines } from '../src/content/lines.ts';

const args = process.argv.slice(2);
const only = args.includes('--variant') ? args[args.indexOf('--variant') + 1] : null;
const config = JSON.parse(await readFile('content/config.json', 'utf8'));
const PROXY = config.live.proxyUrl.replace(/\/$/, '');
const exists = (f) => access(f).then(() => true, () => false);
const TMP = '.bake-tmp';
await mkdir(TMP, { recursive: true });
const report = [];

// memory scenes are shared by both copies: the CGI copy's edits win, so it is baked last
for (const variant of ['photo', 'cgi'].filter((v) => !only || v === only)) {
  const ov = await (await fetch(`${PROXY}/overrides?variant=${variant}&t=${Date.now()}`)).json();
  // images
  const recipesFile = 'art/cgi/v3/recipes.json';
  const recipes = variant === 'cgi' ? JSON.parse(await readFile(recipesFile, 'utf8')) : null;
  for (const [name, m] of Object.entries(ov.media ?? {})) {
    const res = await fetch(`${PROXY}/media/${variant}/${encodeURIComponent(name)}?v=${m.v}`);
    if (!res.ok) { report.push(`! ${variant} ${name}: ${res.status}`); continue; }
    const jpg = `${TMP}/${name}.jpg`;
    await writeFile(jpg, Buffer.from(await res.arrayBuffer()));
    const mediaDir = variant === 'cgi' ? 'variants/cgi/media' : 'public/media';
    const square = /^(ITEM\.|MEM\.[A-Z]+\d+$)/.test(name);
    const isMedia = await exists(`${mediaDir}/${name}.webp`) || variant === 'photo' || !/^(PLATE|OUTFIT|DLOOK|CLAY|MODEL|FACE)\./.test(name);
    if (isMedia) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', jpg, '-vf', square ? 'scale=384:384' : 'scale=720:-2', '-c:v', 'libwebp', '-quality', '72', `${TMP}/out.webp`]), await writeFile(`${mediaDir}/${name}.webp`, await readFile(`${TMP}/out.webp`));
    if (variant === 'cgi') {
      await writeFile(`art/cgi/v3/${name}.jpg`, await readFile(jpg));
      // the worker's live swaps read plates and per-avatar bases from variants/cgi/live
      const live = name.startsWith('PLATE.') ? `variants/cgi/live/${name}.jpg` : `variants/cgi/live/BASE.${name}.jpg`;
      if (await exists(live)) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', jpg, '-vf', 'scale=768:-2', '-q:v', '4', live]);
      if (recipes?.[name] && m.prompt) recipes[name].prompt = m.prompt;
    }
    report.push(`image ${variant} ${name}`);
  }
  if (recipes) await writeFile(recipesFile, JSON.stringify(recipes, null, 1));
  // the script: the whole edited script when the studio has one, otherwise single-line edits
  const storyFile = variant === 'cgi' ? 'content/cgi/story.json' : 'content/story.json';
  const story = JSON.parse(await readFile(storyFile, 'utf8'));
  const memories = JSON.parse(await readFile('content/memories.json', 'utf8'));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (ov.script) {
    const next = { ...story, episodes: ov.script.story.episodes, dates: ov.script.story.dates };
    if (!same(next, story)) { await writeFile(storyFile, JSON.stringify(next, null, 1)); report.push(`edited script (rev ${ov.script.rev}) into ${storyFile}`); }
    if (!same(ov.script.memories, memories)) { await writeFile('content/memories.json', JSON.stringify(ov.script.memories, null, 1)); report.push(`edited memory scenes into content/memories.json (from the ${variant} copy)`); }
    continue;
  }
  const all = collectLines(story, memories);
  const n = applyLines(all.filter((l) => !l.id.startsWith('mem:')), ov.lines ?? {});
  const m = applyLines(all.filter((l) => l.id.startsWith('mem:')), ov.lines ?? {});
  if (n) { await writeFile(storyFile, JSON.stringify(story, null, 1)); report.push(`${n} line edit(s) in ${storyFile}`); }
  if (m) { await writeFile('content/memories.json', JSON.stringify(memories, null, 1)); report.push(`${m} memory line edit(s)`); }
}
execFileSync('rm', ['-rf', TMP]);
console.log(report.length ? report.join('\n') : 'nothing to bake');
console.log('Note: script edits go into the story JSON, not the markdown script in docs/.');
