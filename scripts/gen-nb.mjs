// The Nano Banana 2 rebuild of every CGI image (docs/image-rules.md). Phase 1 was OP00 up to the split, Alicia
// only; phase 2 is everything else and the other avatars. Built from the live studio script and Sam's edited prompts. Prompts follow the house order: the shot
// (framing, action, who and what they wear) first, then place, light and style, then the references, with
// nothing that contradicts the shot (no "keep the face" for someone facing away).
// Writes art/cgi/v4/<code>.<take>.jpg and art/cgi/v4/prompts.json. Shots marked av also get .nia and .rose
// versions, edited from the picked .alicia take (art/cgi/v4/picks.json, default take 1) so the shot stays the same.
// Sets: OP00 HUB00 D01 T01 K01 PLATES EXTRA MEM ITEMMEM STUDIO AVATAR, and AV (the .nia/.rose edits of the sets given).
// Usage: NODE_USE_ENV_PROXY=1 node scripts/gen-nb.mjs [--set OP00,K01] [--only OP00.7.3] [--takes 2] [--force] [--av]
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { runware, download } from './runware.mjs';

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const ONLY = arg('--only')?.split(',') ?? null;
const FORCE = args.includes('--force');
const TAKES = Number(arg('--takes') ?? 2);
const MODEL = 'google:4@3';
const OUT = 'art/cgi/v4';
const REF = 'art/cgi/refs';
await mkdir(OUT, { recursive: true });
const exists = (f) => access(f).then(() => true, () => false);
const PICKS = JSON.parse(await readFile(`${OUT}/picks.json`, 'utf8').catch(() => '{}'));
export const pick = (code) => `${OUT}/${code}.${PICKS[code] ?? 1}.jpg`;

// tone and style: after the shot, never before it
const STYLE = 'Style: a polished real-time 3D game CGI render in Unreal Engine 5 style from a premium otome romance game, not a photograph. Smooth skin with soft subsurface scattering, silky strand-rendered hair, natural eyes (both the same size and looking the same way, irises in natural colours that never glow), natural adult proportions, any visible hand with exactly five relaxed fingers. Soft cinematic light with a gentle rim light and bloom, shallow depth of field. No text, no captions, no logos, no watermark.';

const NAME = { alicia: 'Alicia', nia: 'Nia', rose: 'Rose', daniel: 'Daniel', theo: 'Theo', kai: 'Kai', maya_young: 'Maya', maya: 'Maya', gwen: 'Gwen', connor: 'Connor' };
const SHE = new Set(['alicia', 'nia', 'rose', 'maya_young', 'maya', 'gwen']);
const PLACE = {
  DORM_HALL: 'the dorm hallway', DORM_ROOM: 'the dorm room', UNION_HALL: 'the student union hall', CAMPUS_QUAD: 'the campus quad', ASTRA_HALLWAY: 'the studio hallway', DOYLE_KITCHEN: 'the family kitchen', BUSHWICK_BAR: 'the bar', BUSHWICK_STREET: 'the street', MAYA_HOUSE: 'the dining room',
  FIELD_PAST: 'the field behind the house', ALICIA_APT_BEDROOM: 'her bedroom', LITTLE_BEAN: 'the cafe', ASTRA_STUDIO: 'the studio', BLOOM_TERRACE: 'the rooftop garden', VELLISTRA_ROOFTOP: 'the glass rooftop ballroom', VELLISTRA_BALCONY: 'the glass balcony',
};

/**
 * A shot. who: the people with a reference, each { id, face: true | false, note? } (face false: facing away or
 * hidden, so the reference gives hair, build and skin tone only). loc: the place reference. prev: an earlier
 * shot whose camera and framing this one keeps.
 */
const SHOTS = [];
let SET = 'OP00';
const shot = (code, o) => SHOTS.push({ code, set: SET, who: [], ...o });

// OP00.1: the field, fifteen years ago (Sam's prompts for 1.1 and 1.3)
shot('OP00.1.1', {
  loc: 'FIELD_PAST', who: [{ id: 'maya_young', face: false }, { id: 'alicia', face: false, note: 'the little girl is her at eight: give the girl the same hair colour and skin tone, as a child' }],
  shot: 'Wide shot from behind at night: a young mother and her eight-year-old daughter stand side by side in a grassy field, both facing away from the camera, looking up at a huge green and violet aurora rippling across the sky. The mother is half bent over toward her daughter, one arm raised, pointing up at the aurora. The mother wears a dark knit cardigan and dark trousers; the girl, with long chestnut wavy hair, wears a small cardigan and jeans. Neither face is visible.',
  light: 'Night, fifteen years ago, lit by the aurora: dreamlike, nostalgic, glowing.',
});
shot('OP00.1.2', {
  loc: 'FIELD_PAST', who: [{ id: 'maya_young', face: true }],
  shot: 'Close-up of Maya, a young mother, kneeling in the grass at night, her head turned down and to the side toward her little daughter (only the back of the girl\'s long chestnut hair shows at the edge of the frame). Maya smiles at her with deep love, green and violet aurora light on her face. She wears a dark knit cardigan.',
  light: 'Night in the field under the aurora, soft and tender.',
});
shot('OP00.1.3', {
  loc: 'FIELD_PAST', who: [{ id: 'maya_young', face: true }, { id: 'alicia', face: false, note: 'the little girl is her at eight: give the girl the same hair colour and skin tone, as a child' }],
  shot: 'Night in the field: in the foreground an eight-year-old girl with long chestnut wavy hair kneels in the grass with her back to the camera, reaching toward her mother. Facing her and the camera, her mother Maya has collapsed onto her knees, her body half dissolved into glowing golden sand that streams away from her up into the green and violet aurora high above. Maya wears a dark knit cardigan and dark trousers.',
  light: 'Night under the aurora, golden light from the dissolving sand: dreamlike, frightening and beautiful.',
});
// OP00.2: her bedroom, dawn
shot('OP00.2.1.alicia', { av: true,
  loc: 'ALICIA_APT_BEDROOM', who: [{ id: 'alicia', face: true }],
  shot: 'Medium close-up of Alicia sitting bolt upright in bed, just woken from a nightmare with a gasp, one hand pressed to her chest, eyes wide, her hair messy from sleep. She wears a soft oversized white sleep t-shirt. Beside her on the pillow her phone lights up and buzzes.',
  light: 'Dawn: soft pink morning light through the window.',
});
shot('OP00.N1', {
  loc: 'ALICIA_APT_BEDROOM',
  shot: 'Close-up of a small flat-screen TV on a wooden dresser in the bedroom: the TV shows a morning news broadcast, a female news anchor at a desk and, behind her on the screen, a dramatic image of the sun throwing out a huge solar flare. The TV picture has no words, no captions and no news banner.',
  light: 'Dawn light in the room; the TV glows.',
});
// OP00.3: the cafe
shot('OP00.3.1', {
  loc: 'LITTLE_BEAN', who: [{ id: 'kai', face: true }],
  shot: 'Medium shot of Kai sitting alone at a small round cafe table by the window, two coffee cups already waiting on the table. He has just looked up toward the camera with a small half-smile. He wears a navy cashmere overcoat over a black turtleneck.',
  light: 'Morning light through the cafe window, warm and calm.',
});
// OP00.4 to OP00.6: the studio
shot('OP00.4.1', {
  loc: 'ASTRA_STUDIO',
  shot: 'Wide shot of the bright fashion studio: four dress forms stand in a row wearing her new storm collection, sleek gowns in dark storm greys, deep greens and violets with lightning-like seams; a big moodboard of storm photographs on the brick wall, rolling racks behind. No people.',
  light: 'Late morning sun through the skylight.',
});
shot('OP00.4.2', {
  loc: 'ASTRA_STUDIO', who: [{ id: 'theo', face: true }],
  shot: 'Medium shot of Theo leaning in the studio doorway, holding a large flat art portfolio under one arm, a teasing smile toward the camera. He wears a salmon linen shirt with the sleeves rolled up, ink smudges on his fingers.',
  light: 'Late morning sun.',
});
shot('OP00.5.1', {
  loc: 'ASTRA_STUDIO',
  shot: 'Medium wide shot: a tall fashion model stands on a small round fitting platform in the middle of the studio, seen from behind so her face is not visible, her dark hair in a sleek low bun, wearing a plain nude-beige slip. Clothing racks have been wheeled in around her.',
  light: 'Afternoon light.',
});
shot('OP00.6.1', {
  loc: 'ASTRA_STUDIO', who: [{ id: 'daniel', face: true }],
  shot: 'Medium shot of Daniel standing in the studio doorway with a nervous, hopeful smile, holding a thermos in one hand and a folded wool blanket under his arm. He wears a camel overcoat over a cream knit sweater.',
  light: 'Dusk: the studio lamps are on, blue evening light through the skylight.',
});
// OP00.7: the rooftop, the storm
shot('OP00.7.1.alicia', { av: true,
  loc: 'BLOOM_TERRACE', who: [{ id: 'alicia', face: true }, { id: 'daniel', face: true }],
  shot: 'Wide shot of the fairy-lit rooftop garden at night. Alicia stands at the brick parapet on the left, wrapped in a wool blanket over a long camel wool coat, looking up at the sky; Daniel stands beside her on the right in a camel overcoat over a cream knit sweater, watching her instead of the sky. Both are seen in three-quarter view. Beyond them the Brooklyn skyline glitters and the sky is just starting to ripple green.',
  light: 'Night: string lights and the first green glow of the aurora.',
});
shot('OP00.7.2.alicia', { av: true,
  loc: 'BLOOM_TERRACE', who: [{ id: 'alicia', face: true }],
  shot: 'Close-up of Alicia\'s face, looking up at the sky in awe, eyes wet, lips parted, a wool blanket wrapped around her shoulders. Green and violet aurora light ripples across her face.',
  light: 'Night, lit by the aurora.',
});
shot('OP00.7.3', {
  loc: 'BLOOM_TERRACE', who: [{ id: 'daniel', face: true }],
  shot: 'Low-angle shot looking up at Daniel down on one knee on the gravel, holding up an open ring box with both hands, his hands trembling, looking up toward the camera with hope and nerves. He wears a camel overcoat over a cream knit sweater. The green aurora fills the sky above him, string lights overhead.',
  light: 'Night, aurora green light from above.',
});
shot('OP00.7.4', {
  loc: 'BLOOM_TERRACE', prev: 'OP00.7.3', who: [{ id: 'kai', face: true }],
  shot: 'The same low-angle shot as image 1, but now Kai is the one kneeling on one knee on the gravel, holding up the open ring box, eyes burning with emotion, looking up toward the camera. He wears a midnight-blue tuxedo with a white shirt and a navy bow tie. The green aurora above.',
  light: 'Night, aurora green light, a faint digital flicker in the light.',
});
shot('OP00.N2.alicia', { av: true,
  loc: 'BLOOM_TERRACE', who: [{ id: 'alicia', face: true }],
  shot: 'Close-up of Alicia, shocked and frightened, staring down at someone kneeling in front of her (out of frame), a wool blanket around her shoulders. The aurora above pulses, with a faint digital glitch distortion in the light.',
  light: 'Night, harsh pulsing aurora light.',
});
shot('OP00.7.5', {
  loc: 'BLOOM_TERRACE', prev: 'OP00.7.3', who: [{ id: 'theo', face: true }],
  shot: 'The same low-angle shot as image 1, but now Theo is the one kneeling on one knee on the gravel, barefoot, holding up the open ring box, smiling softly as if he already knows the answer, looking up toward the camera. He wears a loose cream linen shirt. The green aurora above.',
  light: 'Night, aurora green light.',
});
shot('OP00.7.6', {
  loc: 'BLOOM_TERRACE', prev: 'OP00.7.3', who: [{ id: 'daniel', face: true }],
  shot: 'The same low-angle shot as image 1: Daniel still kneeling with the open ring box, now confused, looking up toward the camera. He wears a camel overcoat over a cream knit sweater. The aurora above pulses bright white.',
  light: 'Night, a bright white pulse of aurora light.',
});
// OP00.8: the split (Sam's prompt)
shot('OP00.8.1', {
  who: [{ id: 'daniel', face: true, note: 'the man in the LEFT shard only (short black hair), a few years younger; match his face' }, { id: 'theo', face: true, note: 'the man in the MIDDLE shard only (light blond hair); match his face' }, { id: 'kai', face: true, note: 'the man in the RIGHT shard only (dark purple curls); match his face' }],
  shot: 'The picture shatters into three tall jagged shards of glass side by side, pulling apart from each other. Left shard: a close-up of Daniel (short straight black hair) a few years younger, laughing freely, warm golden light. Middle shard: a close-up of Theo (light blond hair) with a dark hood half up over his blond hair, a smear of green paint on his cheek, a half grin. Right shard: a close-up of Kai (dark purple curls), serious and unreadable, city lights blurred behind him. Each man appears once, only in his own shard. Streaks of glowing solar energy tear away from the edges of every shard in all directions, as if pulling the shards apart. Darkness between the shards.',
  light: 'Cosmic golden and aurora-green light.',
});

// ---- K01, Kai's first date (the Vellistra gala): she is in frame in her date look. Only her outfit is clay,
// so the player's own look can be put on her later; her face, hair, skin and everything else are real.
SET = 'PLATES';
const CLAY_LOOK = 'her outfit is a plain sleeveless fitted midi dress and simple heels, and only the outfit is made of smooth matte light-grey clay, like an unpainted plaster sculpture of the clothes; her face, skin, hair and hands are fully real and in natural colour';
const her = { id: 'alicia', face: true, clay: true };
shot('PLATE.REVEAL.K01.alicia', {
  loc: 'VELLISTRA_ROOFTOP', who: [her],
  shot: `Full-length shot of Alicia, head to toe in frame, standing at the top of the glass staircase as she arrives at a black-tie gala, facing the camera in a relaxed three-quarter pose, a small confident smile. ${CLAY_LOOK}. Behind her, the glittering ballroom with elegant guests in black tie, softly out of focus.`,
  light: 'Night: warm golden candlelight and the city lights through the glass walls.',
});
shot('PLATE.K01.3.1.alicia', {
  av: true, loc: 'VELLISTRA_ROOFTOP', who: [her, { id: 'kai', face: true }],
  shot: `Wide shot of the grand rooftop gala: Kai stands by the bar in a midnight-blue tuxedo, turning as Alicia walks up to him; she is on the left, seen in three-quarter view from the side, full length; ${CLAY_LOOK}. Round candlelit tables, a string quartet and elegant donors in black tie around them, a huge screen on one wall showing slow footage of the sun.`,
  light: 'Night: golden candlelight, the Manhattan skyline through the glass walls.',
});
shot('PLATE.K01.2.2.alicia', {
  av: true, loc: 'VELLISTRA_ROOFTOP', who: [{ id: 'alicia', face: false, clay: true }, { id: 'kai', face: true }],
  shot: `Over-the-shoulder shot from behind Alicia, who stands at the foot of a glass staircase with her back to the camera (her face is not visible); ${CLAY_LOOK}. At the top of the staircase Kai, in a midnight-blue tuxedo, stands beside an older donor; he has stopped mid-sentence and stares down at her, quietly undone.`,
  light: 'Night: golden ballroom light.',
});
shot('PLATE.K01.4.1.alicia', {
  av: true, loc: 'VELLISTRA_BALCONY', who: [her, { id: 'kai', face: true }],
  shot: `Medium two-shot on the quiet glass balcony: Alicia stands at the glass railing on the left, turned toward Kai, ${CLAY_LOOK}. Kai, on the right in a midnight-blue tuxedo with his bow tie loosened, leans on the railing and stares at her, searching her face. The city lights far below.`,
  light: 'Night: cool city light and warm party light spilling from the glass doors.',
});
shot('PLATE.K01.4.2.alicia', {
  av: true, loc: 'VELLISTRA_BALCONY', who: [{ id: 'alicia', face: false, clay: true }, { id: 'kai', face: false }],
  shot: `Alicia stands in the foreground of the glass balcony with her back to the camera (her face is not visible), full length, ${CLAY_LOOK}. Beyond her, Kai in a midnight-blue tuxedo walks away through the glass doors into the golden ballroom without looking back, seen from behind.`,
  light: 'Night: golden light through the doors, the city lights below.',
});

await import('./nb-sets.mjs').then((m) => m.define({ shot, set: (x) => { SET = x; }, SHOTS, pick }));
avatarEdits();

/** The .nia and .rose versions of every av shot: an edit of the picked .alicia take, so nothing else changes. */
function avatarEdits() {
  for (const s of [...SHOTS]) {
    if (!s.av) continue;
    const base = s.code.replace(/\.alicia$/, '');
    const her = s.who.find((w) => w.id === 'alicia');
    for (const av of ['nia', 'rose']) {
      const keep = s.painted === 'both' ? 'her face (for the face painted in the mural) and her hair colour, hairstyle and skin tone (for the woman seen from behind)'
        : her && !her.face && !s.painted ? 'her hair colour, hairstyle and skin tone (her face is not visible in this shot)' : 'her face, skin tone, eyes and exact hairstyle, length and colour (braids stay braids, curls stay curls)';
      SHOTS.push({ code: `${base}.${av}`, set: 'AV', of: s.set, who: [], dep: s.code, square: s.square, edit: { refs: [pick(s.code), `${REF}/CHAR.${av}.jpg`], notes: `Image 1 is the finished shot. Image 2 is ${NAME[av]}: give the woman in image 1 ${keep} from image 2.` },
        shot: `Edit image 1: ${s.painted === true ? `repaint the woman's face in the painting or mural as ${NAME[av]}, the woman in image 2, in the same paint and light` : s.painted === 'both' ? `replace the young woman (Alicia) walking in the street, and the face painted in the mural, with ${NAME[av]}, the woman in image 2` : `replace the young woman (Alicia) with ${NAME[av]}, the woman in image 2`}. Keep everything else in image 1 exactly the same: the camera, framing, pose, gesture, expression, her clothes, every other person, the place and the light. The result is the scene of image 1 with only her changed; never return image 2 or a portrait on a plain background.` });
    }
  }
}

// people get the character style; empty places the set style; a shot that shows written words says only those
const STYLE_SET = 'Style: a polished real-time 3D game environment render in Unreal Engine 5 style from a premium otome romance game, not a photograph. Clean stylised materials, cinematic light with gentle bloom, soft global illumination, shallow depth of field. No text, no captions, no logos, no watermark.';
function styleOf(s) {
  const st = s.who.length || s.set === 'AV' || s.set === 'PLATES' ? STYLE : STYLE_SET;
  return s.words ? st.replace('No text, no captions, no logos, no watermark.', 'No captions, no logos, no watermark, and no words except the ones the shot describes, spelled exactly.') : st;
}

function prompt(s) {
  const refs = [];
  const notes = [];
  if (s.edit) return { refs: s.edit.refs, text: `${s.shot}\n${styleOf(s)}\nReferences: ${s.edit.notes}` };
  if (s.prev) { refs.push(pick(s.prev)); notes.push(`Image ${refs.length} is the previous shot: keep its camera angle, framing, place and light, and change only what the shot above describes.`); }
  if (s.loc) { refs.push(`${REF}/LOC.${s.loc}.jpg`); notes.push(`Image ${refs.length} is ${PLACE[s.loc] ?? 'the place'}: use its architecture, materials and colours. Frame the shot as described above, not as image ${refs.length} is framed.`); }
  for (const w of s.who) {
    refs.push(`${REF}/CHAR.${w.id}.jpg`);
    const n = NAME[w.id];
    const pr = SHE.has(w.id) ? 'her' : 'his';
    const clothes = w.clay ? `${pr === 'her' ? 'Her' : 'His'} clothes are the grey clay outfit described above, not the clothes in this image.` : 'The clothes are as described above, not as in this image.';
    const take = w.note ? `${n}: ${w.note}.` : w.face
      ? `${n}: match ${pr} face, hair and build. ${clothes}`
      : `${n}: match ${pr} hair colour, hairstyle, build and skin tone only; the face is not visible in this shot. ${clothes}`;
    notes.push(`Image ${refs.length} is ${take}`);
  }
  if (!s.who.length && !s.prev) notes.push('No people appear except as described above.');
  return { refs, text: `${s.shot}\n${s.light}\n${styleOf(s)}\nReferences: ${notes.join(' ')}` };
}

const uploads = new Map();
async function up(file) {
  if (uploads.has(file)) return uploads.get(file);
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=\'min(1536,iw)\':-2', '-q:v', '3', '-f', 'mjpeg', '-'], { maxBuffer: 5e7 });
  const [r] = await runware([{ taskType: 'imageUpload', image: `data:image/jpeg;base64,${buf.toString('base64')}` }]);
  uploads.set(file, r.imageUUID);
  return r.imageUUID;
}
let cost = 0;
const log = {};
async function render(s, take) {
  const out = `${OUT}/${s.code}.${take}.jpg`;
  const p = prompt(s);
  log[s.code] = { prompt: p.text, refs: p.refs };
  if (!FORCE && (await exists(out))) return;
  if (DRY) { planned.push(out); return; }
  const [w, h] = s.square ? [1024, 1024] : [768, 1376];
  const task = { taskType: 'imageInference', model: MODEL, width: w, height: h, numberResults: 1, outputFormat: 'JPG', includeCost: true, positivePrompt: p.text };
  if (p.refs.length) task.inputs = { referenceImages: await Promise.all(p.refs.map(up)) };
  const [r] = await runware([task]);
  cost += Number(r.cost) || 0;
  await download(r.imageURL, out);
  console.log('ok', out);
}
const SETS = (arg('--set') ?? 'OP00').split(',');
const AV = args.includes('--av');
const DRY = args.includes('--dry');
const planned = [];
const want = (s) => (s.set === 'AV' ? AV && SETS.includes(s.of) : SETS.includes(s.set)) && (!ONLY || ONLY.some((o) => s.code === o || s.code.startsWith(`${o}.`)));
const run = async (list) => {
  const q = list.flatMap((s) => Array.from({ length: s.edit ? 1 : TAKES }, (_, t) => [s, t + 1]));
  await Promise.all(Array.from({ length: 5 }, async () => { while (q.length) { const [s, t] = q.shift(); try { await render(s, t); } catch (e) { console.error('FAIL', s.code, String(e).slice(0, 300)); process.exitCode = 1; } } }));
};
// shots that keep an earlier shot's camera wait for it
// a shot that keeps an earlier shot's camera, or edits it, waits for it: run in waves by depth
const byCode = new Map(SHOTS.map((s) => [s.code, s]));
const depth = (s) => { const d = s.prev ?? s.dep; return d && byCode.has(d) ? 1 + depth(byCode.get(d)) : 0; };
const todo = SHOTS.filter(want);
for (let k = 0; todo.some((s) => depth(s) >= k); k++) await run(todo.filter((s) => depth(s) === k));
for (const s of SHOTS) log[s.code] ??= { prompt: prompt(s).text, refs: prompt(s).refs };
const old = JSON.parse(await readFile(`${OUT}/prompts.json`, 'utf8').catch(() => '{}'));
await writeFile(`${OUT}/prompts.json`, JSON.stringify({ ...old, ...log }, null, 1));
if (DRY) console.log(planned.join('\n'), `\n${planned.length} to render, about $${(planned.length * 0.069).toFixed(2)}`);
else console.log(`done, $${cost.toFixed(3)}`);
