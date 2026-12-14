// New reference images, all with Nano Banana 2 (google:4@3), for approval before they replace the old ones:
//  - one character portrait each (face and upper two thirds, generic clothes, plain backdrop), made from the
//    old multi-view sheet so the face stays the same;
//  - every location fully realised (real materials and colour, no clay), from the old clay layout.
// Writes art/cgi/refs2/CHAR.<id>.<take>.jpg and art/cgi/refs2/LOC.<loc>.<take>.jpg (existing files are kept).
// Usage: NODE_USE_ENV_PROXY=1 node scripts/gen-refs-nb.mjs [--only kai,ASTRA_STUDIO] [--takes 2] [--force]
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { runware, download } from './runware.mjs';

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const ONLY = arg('--only')?.split(',') ?? null;
const FORCE = args.includes('--force');
const MODEL = 'google:4@3';
const OUT = 'art/cgi/refs2';
await mkdir(OUT, { recursive: true });
const exists = (f) => access(f).then(() => true, () => false);

const STYLE = 'Polished real-time 3D game CGI, Unreal Engine 5 style render from a premium otome romance game, not a photograph: handsome K-pop idol looks, smooth skin with soft subsurface scattering, silky strand-rendered hair, eyes of natural size and shape with realistic irises in deep natural colours (never glowing), soft relaxed eyelids, soft cinematic lighting with a gentle rim light. Natural adult proportions. No text, no captions, no logos, no watermark.';
const ENV = 'Polished real-time 3D game environment art, Unreal Engine 5 style background from a premium otome romance game, not a photograph: rich stylised materials and textures in full natural colour, glossy cinematic lighting with gentle bloom, soft global illumination. An empty scene: no people, no figures, no mannequins. No text, no captions, no logos, no watermark.';

// the cast: the old sheet (who they are), a few words on them, and plain everyday clothes
const CAST = {
  daniel: { from: 'art/cgi/sheets/daniel.gpt.1.jpg', who: 'Daniel, a warm, gentle young man in his early twenties', wear: 'a plain heather-grey crew-neck t-shirt and dark blue jeans' },
  theo: { from: 'art/cgi/sheets/theo.gpt.1.jpg', who: 'Theo, a playful young artist in his mid twenties', wear: 'a plain white crew-neck t-shirt and black jeans' },
  kai: { from: 'art/cgi/sheets/kai.gptP.1.jpg', who: 'Kai, a composed young man in his early twenties with dark purple curls', wear: 'a plain charcoal crew-neck t-shirt and dark grey trousers' },
  gwen: { from: 'art/cgi/sheets/gwen.gptB.1.jpg', who: 'Gwen, a bubbly young woman of about twenty with a blond bob, a gold streak and a feather earring', wear: 'a plain light-blue t-shirt and blue jeans' },
  connor: { from: 'art/cgi/sheets/connor.gptS.1.jpg', who: 'Connor, a broad young man in his late twenties with a buzzcut', wear: 'a plain navy crew-neck t-shirt and jeans' },
  maya: { from: 'art/cgi/sheets/maya.gptS.1.jpg', who: 'Maya, a warm woman in her fifties with long dark wavy hair and a silver streak', wear: 'a plain cream crew-neck sweater and dark trousers' },
  maya_young: { from: 'art/cgi/sheets/maya_young.gptSame.1.jpg', who: 'Maya at about thirty, a warm young mother with long dark wavy hair', wear: 'a plain grey t-shirt and blue jeans' },
  alicia: { from: 'art/cgi/flow/avatar.alicia.1.jpg', who: 'the heroine, a young woman in her early twenties', wear: 'a plain white fitted t-shirt and light-blue jeans' },
  nia: { from: 'art/cgi/flow/avatar.nia.1.jpg', who: 'the heroine, a young woman in her early twenties', wear: 'a plain white fitted t-shirt and light-blue jeans' },
  rose: { from: 'art/cgi/flow/avatar.rose.1.jpg', who: 'the heroine, a young woman in her early twenties', wear: 'a plain white fitted t-shirt and light-blue jeans' },
};
const charPrompt = (c) => `${STYLE}
A single character reference portrait of exactly one person, shown once: ${c.who}. Image 1 is their old character sheet: keep the same face, features, skin tone, eye colour, age, hair colour, hair length and hairstyle exactly, but do not copy its layout or its clothes.
Framing: from just above the head down to mid-thigh (the upper two thirds of the body), standing facing the camera with a slight three-quarter turn, arms relaxed, a calm, friendly, natural expression, looking at the camera.
Clothes: ${c.wear}. No jewellery or accessories beyond what is part of who they are.
Background: a plain soft light-grey studio backdrop with even, soft light. One figure only: no other views, no close-up insets, no text.`;

// the places: the old clay layout (image 1) and what the place is
const LOC = {
  FIELD_PAST: 'an open grassy field behind a small-town house at night: long grass, a wooden fence, a line of distant trees, the house lights far off, under a huge rippling green and violet aurora',
  ALICIA_APT_BEDROOM: 'a small, cosy Brooklyn apartment bedroom at dawn: a bed with rumpled linen sheets, a dresser with a small TV, a window with soft pink morning light, plants, fashion sketches pinned on the wall',
  LITTLE_BEAN: 'a small corner cafe in Brooklyn in the morning: warm wooden tables, a bay window, a counter with pastries under glass, an espresso machine, plants, warm light',
  ASTRA_STUDIO: 'a bright fashion design studio in an old Brooklyn industrial building in late morning: exposed red brick walls, a big glass skylight, rolling clothing racks of colourful garments, dress forms, a long cutting table with fabric, a moodboard of photos',
  ASTRA_HALLWAY: 'a long narrow hallway in an old Brooklyn industrial building at night: painted brick, doors along one side, ceiling lights, a door at the far end',
  BLOOM_TERRACE: 'a fairy-lit rooftop garden in Brooklyn at night: planters with flowers and small trees, string lights, a brick parapet, gravel, the glittering Manhattan skyline beyond',
  DORM_HALL: 'a long college dorm hallway in warm afternoon light: doors on both sides, notice boards, a window at the far end, a worn carpet floor',
  DORM_ROOM: 'a tiny college dorm room for two in the evening: two narrow beds with colourful bedding, two desks, a mirror, fairy lights, posters on the walls',
  UNION_HALL: 'a student union hall at night set up for a formal dance: a wide open dance floor, a DJ table on a low stage at the back, string lights overhead, a long table with a punch bowl along one wall. An indoor hall with walls and a ceiling, no sky',
  CAMPUS_QUAD: 'a college quad at night: a wide lawn crossed by paved paths, old red-brick buildings with a few lit windows, iron lamp posts, a few trees',
  DOYLE_KITCHEN: 'a warm, cluttered family kitchen in a Queens house in the morning: wooden counters, a fridge covered in magnets and photos, a small kitchen table, a window with morning light',
  BUSHWICK_BAR: 'a small dim Bushwick bar at night: a long wooden bar with stools, a worn leather corner booth, shelves of old records, candles in jars, a small TV above the bar, warm amber light. An indoor room with walls and a ceiling, no windows',
  BUSHWICK_STREET: 'an empty Bushwick street at 1 a.m.: wet asphalt reflecting orange street lamps, brick warehouses covered in graffiti, a huge brick wall, steam rising from a grate',
  MAYA_HOUSE: 'a warm brownstone dining room in the evening: a long dining table set for ten with candles, a tall window to the street, a doorway to the hall and a swinging kitchen door, framed family photos on the walls',
  VELLISTRA_ROOFTOP: 'a glass-walled rooftop ballroom at the top of a Manhattan skyscraper at night: round candlelit tables with white cloths, a glass staircase, golden light, the city lights all around',
  VELLISTRA_BALCONY: 'a quiet glass balcony high above Manhattan at night: a glass railing, golden party light spilling from glass doors, the city lights far below',
};
// indoor places: a solid ceiling, no sky or aurora; drawn from the words alone (their clay layouts have open tops)
const INDOOR = new Set(['ALICIA_APT_BEDROOM', 'LITTLE_BEAN', 'ASTRA_STUDIO', 'ASTRA_HALLWAY', 'DORM_HALL', 'DORM_ROOM', 'UNION_HALL', 'DOYLE_KITCHEN', 'BUSHWICK_BAR', 'MAYA_HOUSE']);
const NO_LAYOUT = new Set(['ALICIA_APT_BEDROOM', 'ASTRA_HALLWAY', 'DORM_HALL', 'DORM_ROOM', 'UNION_HALL', 'BUSHWICK_BAR', 'MAYA_HOUSE']);
const NEW_CLAY = new Set(['DORM_HALL', 'UNION_HALL', 'CAMPUS_QUAD', 'BUSHWICK_BAR', 'MAYA_HOUSE']);
const clayOf = (loc) => (NEW_CLAY.has(loc) ? `art/cgi/v3/CLAY.${loc}.jpg` : `art/raw/CLAY.${loc}.jpg`);
const locPrompt = (loc) => `${ENV}
The place: ${LOC[loc]}.${INDOOR.has(loc) ? '\nAn indoor room: a solid ceiling overhead, walls all around, no open sky, no aurora and no coloured sky light inside; any window shows only an ordinary view.' : ''}
${NO_LAYOUT.has(loc) ? 'Portrait composition, eye-level camera, the room seen from one end.' : 'Image 1 is only a grey clay layout model of this place: keep its layout, camera angle and composition, but render it as a fully finished place with real materials, textures, colours and lighting. Nothing is grey clay: the walls, floors, furniture, sky and city all have their real colours. Portrait composition, eye-level camera.'}`;

async function up(file) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=\'min(1536,iw)\':-2', '-q:v', '3', '-f', 'mjpeg', '-'], { maxBuffer: 5e7 });
  const [r] = await runware([{ taskType: 'imageUpload', image: `data:image/jpeg;base64,${buf.toString('base64')}` }]);
  return r.imageUUID;
}
let cost = 0;
async function render(out, prompt, image) {
  if (!FORCE && (await exists(out))) return;
  const task = { taskType: 'imageInference', model: MODEL, width: 768, height: 1376, numberResults: 1, outputFormat: 'JPG', includeCost: true, positivePrompt: prompt };
  if (image) task.inputs = { referenceImages: [await up(image)] };
  const [r] = await runware([task]);
  cost += Number(r.cost) || 0;
  await download(r.imageURL, out);
  console.log('ok', out, r.cost);
}

const takes = Number(arg('--takes') ?? 2);
const want = (k) => !ONLY || ONLY.includes(k);
const jobs = [];
for (const [id, c] of Object.entries(CAST)) if (want(id)) for (let t = 1; t <= takes; t++) jobs.push(() => render(`${OUT}/CHAR.${id}.${t}.jpg`, charPrompt(c), c.from));
for (const loc of Object.keys(LOC)) if (want(loc)) for (let t = 1; t <= Math.max(1, takes - 1); t++) jobs.push(() => render(`${OUT}/LOC.${loc}.${t}.jpg`, locPrompt(loc), NO_LAYOUT.has(loc) ? null : clayOf(loc)));
const q = [...jobs];
await Promise.all(Array.from({ length: 5 }, async () => { while (q.length) { const j = q.shift(); try { await j(); } catch (e) { console.error('FAIL', String(e).slice(0, 300)); process.exitCode = 1; } } }));
await writeFile(`${OUT}/prompts.json`, JSON.stringify({ model: MODEL, cast: Object.fromEntries(Object.entries(CAST).map(([k, c]) => [k, { from: c.from, prompt: charPrompt(c) }])), places: Object.fromEntries(Object.keys(LOC).map((l) => [l, { from: NO_LAYOUT.has(l) ? null : clayOf(l), prompt: locPrompt(l) }])) }, null, 1));
console.log(`done, $${cost.toFixed(3)}`);
void readFile;
