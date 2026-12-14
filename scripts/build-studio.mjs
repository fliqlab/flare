// Builds the studio's data into dist/studio/: data.json (every image with its recipe) and refs/ (the
// reference images re-rolls send to Runware, so they are on Pages). Run after the builds.
// The downscaled references are kept in studio/refs/ (committed: some sources, like art/raw, are not in the
// repo); they are made from the art files when missing, or all again with --refs.
// Usage: node scripts/build-studio.mjs [--refs]
import { readFile, writeFile, readdir, mkdir, access, cp } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { existsSync } from 'node:fs';

const OUT = 'dist/studio';
const REFS = 'studio/refs';
const REMAKE = process.argv.includes('--refs');
await mkdir(OUT, { recursive: true });
await mkdir(REFS, { recursive: true });
const exists = (f) => access(f).then(() => true, () => false);
const recipes = JSON.parse(await readFile('art/cgi/v3/recipes.json', 'utf8'));
// the Nano Banana 2 rebuild (art/cgi/v4, scripts/gen-nb.mjs) replaces the v3 recipes it covers
const v4 = JSON.parse(await readFile('art/cgi/v4/prompts.json', 'utf8'));
for (const [name, r] of Object.entries(v4)) recipes[name] = { prompt: r.prompt, refs: r.refs, size: /^MEM\.[HM]C\d+$/.test(name) ? [1024, 1024] : [768, 1376], model: 'nano' };
const photoManifest = JSON.parse(await readFile('content/media-manifest.json', 'utf8'));
const cgiMedia = (await readdir('variants/cgi/media')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5));
const photoMedia = (await readdir('public/media')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5));

// reference images: a recipe output is named by its recipe name; anything else by its file
const refs = {};
const refKey = (path) => {
  const m = path.match(/^art\/cgi\/v3\/(.+)\.jpg$/);
  const key = m && !m[1].startsWith('grid.') ? m[1] : `file:${basename(path, '.jpg')}${path.includes('/flow/') ? '.flow' : ''}`;
  if (!refs[key]) {
    const file = `${key.replace(/[^A-Za-z0-9_.-]/g, '_')}.jpg`;
    refs[key] = file;
    if (REMAKE || !existsSync(`${REFS}/${file}`)) {
      if (existsSync(path)) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path, '-vf', "scale='min(1280,iw)':-2", '-q:v', '4', `${REFS}/${file}`]);
      else console.warn(`missing reference ${path}`);
    }
  }
  return key;
};

const group = (name) => {
  if (/^(PLATE|OUTFIT|DLOOK|CLAY|MODEL|FACE)\./.test(name)) return 'Refs';
  if (/^MEM\./.test(name)) return 'Memories';
  if (/^(ESTAB|PORTRAIT|SPLIT|TITLE|AVATAR|LOOK|REVEAL|VENUE|STUDIO|ITEM)/.test(name)) return 'Other';
  return /\.(alicia|nia|rose)$/.test(name) ? 'Story · per avatar' : 'Story';
};

const cgi = {};
for (const name of new Set([...cgiMedia, ...Object.keys(recipes)])) {
  const r = recipes[name];
  const media = cgiMedia.includes(name);
  // intermediates (plates, outfit refs...) are not game media: they are shown from refs/
  const view = media ? `../cgi/media/${name}.webp` : `refs/${refs[refKey(`art/cgi/v3/${name}.jpg`)]}`;
  cgi[name] = { group: group(name), view, media, ...(r ? { prompt: r.prompt, refs: r.refs.map(refKey), size: r.size, model: r.model } : {}) };
}
const photoPrompt = Object.fromEntries(photoManifest.shots.map((s) => [s.code, s.prompt]));
const photo = {};
for (const name of photoMedia) photo[name] = { group: group(name), view: `../media/${name}.webp`, media: true, ...(photoPrompt[name] ? { prompt: `${photoManifest.style}\n${photoPrompt[name]}` } : {}) };

await cp(REFS, `${OUT}/refs`, { recursive: true });
await writeFile(`${OUT}/data.json`, JSON.stringify({ built: new Date().toISOString(), refs, variants: { cgi, photo } }));
console.log(`studio data: ${Object.keys(cgi).length} cgi images, ${Object.keys(photo).length} photo images, ${Object.keys(refs).length} refs`);
