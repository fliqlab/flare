// Installs the live date-scene recipes for the CGI copy: variants/cgi/live/scenes.json and the plates
// (each scene's Nano Banana picture with the styled person's date clothes in plain clay), as 768-wide JPGs.
// The worker's /scene dresses a plate in the player's look. Run after the PLATES set renders.
// Usage: node scripts/build-scenes.mjs
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const V4 = 'art/cgi/v4';
const OUT = 'variants/cgi/live';
const shots = JSON.parse(readFileSync('content/cgi/live-shots.json', 'utf8'));
const prompts = JSON.parse(readFileSync(`${V4}/prompts.json`, 'utf8'));
const picks = existsSync(`${V4}/picks.json`) ? JSON.parse(readFileSync(`${V4}/picks.json`, 'utf8')) : {};
const story = JSON.parse(readFileSync('content/cgi/story.json', 'utf8'));
const take = (code) => `${V4}/${code}.${picks[code] ?? 1}.jpg`;
const text = (code) => { const p = prompts[code]; return String(typeof p === 'string' ? p : p?.prompt ?? '').split('\n')[0]; };

const style = JSON.parse(readFileSync(existsSync(`${OUT}/swaps.json`) ? `${OUT}/swaps.json` : `${OUT}/scenes.json`, 'utf8')).style;
const scenes = {};
const files = [];
for (const [dateId, codes] of Object.entries(shots)) {
  const d = story.dates[dateId];
  const who = d.who === 'HER' ? 'her' : d.guy.toLowerCase();
  for (const code of codes) {
    const perAv = existsSync(take(`PLATE.${code}.alicia`));
    const avs = perAv ? ['alicia', 'nia', 'rose'] : [null];
    for (const av of avs) {
      const name = `PLATE.${code}${av ? `.${av}` : ''}`;
      if (!existsSync(take(name))) throw new Error(`missing ${take(name)}`);
      execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nim=im.resize((768, round(im.height*768/im.width)))\nim.save(sys.argv[2], quality=88)`, take(name), `${OUT}/${name}.jpg`]);
      files.push(name);
    }
    scenes[code] = { plate: `PLATE.${code}${perAv ? '.{avatar}' : ''}.jpg`, who, scene: text(perAv ? `PLATE.${code}.alicia` : `PLATE.${code}`).replace(/^Edit image 1: /, '') || text(code) };
  }
}
// the base shots for the scene text, where the plate is an edit
for (const [code, sc] of Object.entries(scenes)) if (/^replace /.test(sc.scene)) sc.scene = text(prompts[`${code}.alicia`] ? `${code}.alicia` : code);
// what the styled person wears is the player's look, so the default outfit is never described
const noOutfit = (t) => t.replace(/,?\s*(her|his) outfit is [^;]*clothes; (her|his) face, skin, hair and hands are fully real and in natural colour/g, '')
  .split(/(?<=[.;])\s+/).filter((x) => !/\b(wears|wearing|dressed in|in his shirtsleeves)\b/i.test(x)).join(' ').replace(/;\s*$/, '.');
for (const sc of Object.values(scenes)) sc.scene = noOutfit(sc.scene).replace(/;\./g, '.');
writeFileSync(`${OUT}/scenes.json`, JSON.stringify({ style, scenes }, null, 1) + '\n');
// the old /swap recipe and its pictures are replaced by these
for (const f of ['swaps.json', 'PLATE.D01.3.2.jpg', 'PLATE.D01.4.1.jpg', 'PLATE.D01.5.1.jpg', 'PLATE.T01.3.1.jpg', ...['4.1', '4.3'].flatMap((n) => ['alicia', 'nia', 'rose'].map((a) => `BASE.T01.${n}.${a}.jpg`))]) rmSync(`${OUT}/${f}`, { force: true });
console.log(`${files.length} plates, ${Object.keys(scenes).length} scenes`);
