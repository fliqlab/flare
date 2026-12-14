// Puts the picked Nano Banana 2 renders (art/cgi/v4, takes from picks.json, default 1) into the CGI copy's
// media as webp, and keeps the per-avatar code list in step. Plates (PLATE.*) stay in art/cgi/v4 for the live
// swaps. Usage: node scripts/install-nb.mjs [--only OP00,D01.2] [--dry]
import { readFile, writeFile, readdir, rm, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const DRY = args.includes('--dry');
const V4 = 'art/cgi/v4';
const MEDIA = 'variants/cgi/media';
const REF = 'art/cgi/refs';
const exists = (f) => access(f).then(() => true, () => false);
const picks = JSON.parse(await readFile(`${V4}/picks.json`, 'utf8').catch(() => '{}'));

const files = await readdir(V4);
const codes = [...new Set(files.filter((f) => /\.\d+\.jpg$/.test(f)).map((f) => f.replace(/\.\d+\.jpg$/, '')))]
  .filter((c) => !c.startsWith('PLATE.') && (!ONLY || ONLY.some((o) => c === o || c.startsWith(`${o}.`))));
const done = [];
const webp = (src, name, filter) => {
  if (DRY) { done.push(name); return; }
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-vf', filter, '-c:v', 'libwebp', '-quality', '72', `${MEDIA}/${name}.webp`]);
  done.push(name);
};
for (const c of codes) {
  const take = picks[c] ?? 1;
  const src = `${V4}/${c}.${take}.jpg`;
  if (!(await exists(src))) { console.log('! no take', take, 'for', c); continue; }
  const square = /^MEM\.[HM]C\d+$/.test(c);
  webp(src, c, square ? 'scale=720:720' : 'scale=720:-2');
  // the avatar in her everyday clothes is also the styling screen's starting picture for her dates
  const av = c.match(/^AVATAR\.(alicia|nia|rose)$/)?.[1];
  if (av) {
    for (const d of ['T01', 'K01']) webp(src, `LOOK.${d}.${av}`, 'scale=720:-2');
    // the round face for the avatar picker: the top of her reference portrait
    webp(`${REF}/CHAR.${av}.jpg`, `AVATAR.${av}.face`, av === 'rose' ? "crop='min(iw,ih)*0.4':'min(iw,ih)*0.4':(iw-ow)/2:ih*0.07,scale=160:160" : "crop='min(iw,ih)*0.62':'min(iw,ih)*0.62':(iw-ow)/2:ih*0.06,scale=160:160");
  }
  if (c === 'MODEL.TUT01') webp(src, 'LOOK.TUT01', 'scale=720:-2');
}
if (!ONLY || ONLY.includes('VENUE')) webp(`${REF}/LOC.DORM_ROOM.jpg`, 'VENUE.D01', 'scale=720:-2');

// the per-avatar codes: every shot that has .alicia/.nia/.rose versions
const media = (await readdir(MEDIA)).map((f) => f.replace(/\.webp$/, ''));
const perAvatar = new Set(media.filter((m) => /\.(alicia|nia|rose)$/.test(m) && !m.startsWith('AVATAR.')).map((m) => m.replace(/\.(alicia|nia|rose)$/, '')));
// D01 now styles Daniel: one look and one reveal, not one per avatar
for (const c of ['LOOK.D01', 'REVEAL.D01']) {
  perAvatar.delete(c);
  for (const av of ['alicia', 'nia', 'rose']) if (!DRY) await rm(`${MEDIA}/${c}.${av}.webp`, { force: true });
}
// a shot that is no longer per avatar keeps only its plain version
for (const c of codes.filter((x) => !/\.(alicia|nia|rose)$/.test(x))) {
  if (!perAvatar.has(c)) continue;
  perAvatar.delete(c);
  for (const av of ['alicia', 'nia', 'rose']) if (!DRY) await rm(`${MEDIA}/${c}.${av}.webp`, { force: true });
}
const list = [...perAvatar].sort();
if (!DRY) await writeFile('content/cgi/avatar-codes.json', `${JSON.stringify(list, null, 1)}\n`);
// the live look renders start from the approved character references
if (!DRY) for (const av of ['alicia', 'nia', 'rose']) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${REF}/CHAR.${av}.jpg`, '-vf', 'scale=1280:-2', '-q:v', '4', `variants/cgi/live/avatar.${av}.jpg`]);
console.log(`${DRY ? 'would install' : 'installed'} ${done.length} images; ${list.length} per-avatar codes`);
