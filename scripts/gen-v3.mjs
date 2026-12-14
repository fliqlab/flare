// Generates the CGI copy's images for script v3, with the avatar system:
//   final      no Alicia in frame: rendered once.
//   her        Alicia in frame: a scene plate with a grey mannequin in her place, then one swap per avatar
//              (plate + avatar sheet + her outfit for that scene) -> <code>.<avatar>.webp
//   herDirect  her face is in the picture some other way (a mural, a phone, the light): rendered per avatar.
//   date       after a date look is chosen: plate + one swap per avatar in the default date look (the
//              fallback); the game swaps the player's own look in live (worker /swap) from the same plate.
//   dateDirect like date, but rendered per avatar (her mural is in the shot); live edits only her clothes.
// Also: clay sets for the new locations, outfit refs and default date looks per avatar, establishing shots,
// portraits, split shards, the title, styling bases, and memory scenes.
// Writes variants/cgi/media/*.webp, raw files in art/cgi/v3/, content/cgi/avatar-codes.json and
// variants/cgi/live/ (swap plates, sheets and swaps.json for the worker).
// Usage: node scripts/gen-v3.mjs [--step refs,shots,extras,memories] [--only CODE,CODE] [--force] [--review] [--conc 6]
import { readFile, writeFile, mkdir, access, copyFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { runware, download } from './runware.mjs';
import { review, reviewCost } from './review-media.mjs';

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const STEPS = (arg('--step') ?? 'refs,shots,extras,memories').split(',');
const ONLY = arg('--only')?.split(',') ?? null;
const FORCE = args.includes('--force');
const REVIEW = args.includes('--review');
const CONC = Number(arg('--conc') ?? 6);
const MODEL = 'bfl:flux@3-image-klein';
const RAW = 'art/cgi/v3';
const MEDIA = 'variants/cgi/media';
const LIVE = 'variants/cgi/live';
await mkdir(RAW, { recursive: true }); await mkdir(MEDIA, { recursive: true }); await mkdir(LIVE, { recursive: true });
const exists = (f) => access(f).then(() => true, () => false);

export const STYLE = 'Polished real-time 3D game CGI, Unreal Engine 5 style render from a premium otome romance game, not a photograph: handsome K-pop idol looks, smooth skin with soft subsurface scattering, silky strand-rendered hair, eyes of natural size and shape with realistic irises, soft relaxed eyelids and small gentle catchlights (never glowing, never wide or staring), soft cinematic lighting with a gentle rim light and light bloom, gentle aurora green and violet accents in the light, shallow depth of field, intimate visual novel framing. Anatomy: natural adult proportions; both eyes the same size and shape, level, and looking the same way, with irises in deep natural colours that never glow; hands only in frame when the moment needs them, and then each hand has exactly five fingers in a relaxed, natural pose. No text, no captions, no logos, no watermark.';
const ENV = 'Polished real-time 3D game environment art, Unreal Engine 5 style background from a premium otome romance game, not a photograph: clean stylised materials, glossy cinematic lighting with gentle bloom, soft global illumination, gentle aurora green and violet accents in the light, shallow depth of field. An empty scene: no people, no figures, no mannequins, no faces. No text, no captions, no logos, no watermark.';
const PROPS = 'Polished real-time 3D game environment art, Unreal Engine 5 style still life from a premium otome romance game, not a photograph: clean stylised materials, cinematic lighting with gentle bloom, shallow depth of field. No people, no hands, no faces anywhere. No captions, no watermark.';

// ---- the cast
export const SHEET = {
  daniel: 'art/cgi/sheets/daniel.gpt.1.jpg', theo: 'art/cgi/sheets/theo.gpt.1.jpg', kai: 'art/cgi/sheets/kai.gptP.1.jpg',
  gwen: 'art/cgi/sheets/gwen.gptB.1.jpg', connor: 'art/cgi/sheets/connor.gptS.1.jpg', maya: 'art/cgi/sheets/maya.gptS.1.jpg',
  maya_young: 'art/cgi/sheets/maya_young.gptSame.1.jpg',
};
const NAME = { daniel: 'Daniel', theo: 'Theo', kai: 'Kai', gwen: 'Gwen', connor: 'Connor', maya: 'Maya', maya_young: 'Maya' };
export const AVATARS = ['alicia', 'nia', 'rose'];
const avSheet = (av) => `art/cgi/flow/avatar.${av}.1.jpg`;
const EVERYDAY = {
  alicia: 'a cream fine-knit sweater tucked into straight blue jeans and white sneakers',
  nia: 'a light-wash denim jacket over a plain white tee, black skinny jeans and black ankle boots',
  rose: 'a soft sage cardigan over a white camisole, a pleated cream midi skirt and brown loafers',
};
// her outfits per scene (Alicia.2 is the avatar's own everyday clothes, from her sheet)
export const OUTFIT = {
  'Alicia.1': 'a cream cable-knit sweater dress under a long camel wool coat',
  'Alicia.college1': 'an oversized heather-grey college hoodie and black leggings, her hair tied up loosely',
  'Alicia.theo1': 'an oversized oatmeal cardigan over a navy-and-white striped Breton tee and wide-leg jeans',
  'Alicia.kai1': 'a deep emerald-green silk wrap dress and small gold earrings',
};
// the default date looks (starter basics): the fallback when the player's own look can't be rendered
export const DLOOK = {
  D01: { items: ['HB01', 'HB05', 'HB14', 'HB17'], desc: 'an oatmeal knit midi dress, tan loafers, a tan crossbody bag and a camel wool coat' },
  T01: { items: ['HB02', 'HB04', 'HB13', 'HB16'], desc: 'a blush linen sundress, white sneakers, a canvas tote bag and a denim jacket' },
  K01: { items: ['HB03', 'HB06', 'HB15', 'HB18'], desc: 'a black slip dress, black strappy heels, a black clutch and a black blazer' },
};
const LOOK_SPEC = (av, desc) => `${STYLE}
Full-body fashion reference of exactly one woman (a single person, shown once) on a plain light-grey studio background, standing in a relaxed three-quarter pose, head to toe in frame.
Image 1 is her character sheet: keep her face, skin tone, eyes and her exact hairstyle, length and colour (braids stay braids, curls stay curls), but NOT her clothes there.
She wears: ${desc}.
The picture shows only her, once: no item cards, no product shots, no second figure, nothing else on the backdrop.`;

const MANNEQUIN = 'a smooth featureless matte grey clay mannequin of a young woman standing in for her: life size, natural adult female proportions, posed and acting exactly as she is described, a smooth bald grey head with no face details and no hair, no clothes and no colour, the whole figure one plain grey clay material';
const CLAY = (loc) => `art/raw/CLAY.${loc}.jpg`;
const NEW_CLAY = {
  DORM_HALL: 'a long college dorm hallway: doors on both sides, notice boards, a window at the far end, a worn carpet floor',
  UNION_HALL: 'a student union hall set up for a formal dance: a wide open dance floor, a DJ table on a low stage at the back, string lights strung overhead, a long table with a punch bowl along one wall. An indoor hall: walls and a ceiling all around, no sky',
  CAMPUS_QUAD: 'a college quad at night: a wide lawn crossed by paved paths, old brick buildings around it, iron lamp posts, a few bare trees',
  BUSHWICK_BAR: 'a small dim Bushwick bar: a long wooden bar with stools, a corner booth in worn leather, shelves of old records on the wall, a small TV above the bar, a record player behind the bar. An indoor room: walls and a ceiling all around, no sky, no windows',
  MAYA_HOUSE: 'a brownstone dining room: a long dining table set for ten, a tall window looking out to the street, a doorway to the hall on one side and a swinging kitchen door on the other, framed photos on the walls',
};
const setOf = (loc) => (NEW_CLAY[loc] ? `${RAW}/CLAY.${loc}.jpg` : CLAY(loc));

// ---- the shots. WOMAN marks where she is. guys: sheets for whoever is in frame (outfits in the text).
const S = {};
const shot = (code, kind, o) => { S[code] = { kind, guys: [], ...o }; };
// Opening
shot('OP00.1.1', 'final', { set: 'FIELD_PAST', guys: ['maya_young'], face: true, prompt: 'Night, fifteen years ago. A little girl of eight (a child version of the woman in the face reference: the same eyes and long chestnut hair) lies in the grass beside her young mother Maya under a huge rippling green and violet aurora. Far away across the field, a man and a small boy with dark purple curls stand watching the sky. Dreamlike, nostalgic, glowing.' });
shot('OP00.1.2', 'final', { guys: ['maya_young'], face: true, prompt: 'Night in a field under a green and violet aurora. Close on Maya lying in the grass, turned toward her little daughter, smiling at her with love, aurora light on her face; the edge of the girl\'s chestnut hair at the side of the frame.' });
shot('OP00.1.3', 'final', { set: 'FIELD_PAST', guys: ['maya_young'], face: true, prompt: 'Night in the field under the aurora. Maya is starting to glow with soft golden light from within, rising slightly from the grass, smiling; the little eight-year-old girl (child version of the face reference) reaches out for her with both arms. Dreamlike, frightening and beautiful.' });
shot('OP00.2.1', 'herDirect', { outfit: 'Alicia.2', prompt: 'Dawn in a small Brooklyn apartment bedroom. Close on WOMAN sitting up in bed with a gasp, just woken from a dream, one hand at her chest, soft pink morning light through the window, a phone lighting up and buzzing on the pillow beside her.' });
shot('OP00.N1', 'final', { style: PROPS, prompt: 'A small flat-screen TV on a bedroom dresser at dawn, showing a morning news broadcast: a female news anchor at a desk, and behind her on the screen a dramatic image of the sun throwing out a huge solar flare. The TV shows no words, no captions, no lower-third banner: picture only.' });
shot('OP00.3.1', 'final', { reuse: 'art/cgi/flow/final.OP00.3.1.jpg', guys: ['kai'], prompt: 'Kai at their usual cafe table, two cups waiting, half-smile.' });
shot('OP00.4.1', 'final', { set: 'ASTRA_STUDIO', style: ENV, prompt: 'A bright Brooklyn fashion studio in late morning sun: dressmaker mannequins wear silk gowns in aurora greens and violets, a big moodboard of storm photographs, rolling racks.' });
shot('OP00.4.2', 'final', { set: 'ASTRA_STUDIO', guys: ['theo'], prompt: 'A bright Brooklyn fashion studio in late morning. Theo leans in the doorway holding a large flat portfolio under his arm, a teasing smile toward the camera. He wears a salmon linen shirt with rolled sleeves, ink on his fingers.' });
shot('OP00.5.1', 'final', { set: 'ASTRA_STUDIO', prompt: 'Afternoon in the studio. A tall fit model stands on the small fitting platform, back to camera, in a simple nude slip, racks of clothes wheeled in behind her. Her face is not visible.' });
shot('OP00.6.1', 'final', { set: 'ASTRA_STUDIO', guys: ['daniel'], prompt: 'Dusk in the studio. Daniel stands in the doorway with a nervous smile, holding a thermos and a folded wool blanket. He wears a camel overcoat over a cream knit sweater.' });
shot('OP00.7.1', 'her', { outfit: 'Alicia.1', set: 'BLOOM_TERRACE', guys: ['daniel'], prompt: 'Wide shot of a fairy-lit rooftop garden in Brooklyn at night, the skyline glittering beyond, the sky starting to ripple green. WOMAN stands at the parapet wrapped in a wool blanket over her clothes, looking up; Daniel, in a camel overcoat over a cream knit sweater, stands beside her watching her instead of the sky.' });
shot('OP00.7.2', 'her', { outfit: 'Alicia.1', prompt: 'Night on a rooftop. Close on WOMAN wrapped in a wool blanket, green aurora light rippling across her face, eyes wet, lips parted in awe.' });
shot('OP00.7.3', 'final', { set: 'BLOOM_TERRACE', guys: ['daniel'], prompt: 'Low angle on the rooftop at night: Daniel down on one knee on the gravel holding an open ring box, hands shaking, looking up toward the camera with hope. He wears a camel overcoat over a cream knit sweater. Green aurora above.' });
shot('OP00.7.4', 'final', { set: 'BLOOM_TERRACE', guys: ['kai'], prompt: 'Same low angle on the rooftop at night: Kai, his dark purple curls over his brow, kneels on one knee holding an open ring box, eyes burning with emotion, wearing a midnight-blue tuxedo with a white shirt and navy bow tie. Green aurora above.' });
shot('OP00.N2', 'herDirect', { outfit: 'Alicia.1', prompt: 'Night on the rooftop. Close on WOMAN wrapped in a wool blanket, shocked and frightened, staring down at someone kneeling in front of her, the green aurora above pulsing, a faint digital glitch distortion in the light.' });
shot('OP00.7.5', 'final', { set: 'BLOOM_TERRACE', guys: ['theo'], prompt: 'Same low angle on the rooftop at night: Theo kneels on one knee on the gravel, barefoot, in a loose cream linen shirt, holding an open ring box, smiling softly like he already knows the answer. Green aurora above.' });
shot('OP00.7.6', 'final', { set: 'BLOOM_TERRACE', guys: ['daniel'], prompt: 'Low angle on the rooftop at night: Daniel still kneeling with the open ring box, confused, looking up; the aurora above pulses bright white. He wears a camel overcoat over a cream knit sweater.' });
// Hub intro
shot('HUB00.1.1', 'final', { set: 'BLOOM_TERRACE', guys: ['daniel'], prompt: 'Low angle on the rooftop at night: Daniel still kneeling with the open ring box, worried, the aurora fading in the sky behind him. He wears a camel overcoat over a cream knit sweater.' });
shot('HUB00.1.2', 'her', { outfit: 'Alicia.1', set: 'BLOOM_TERRACE', guys: ['daniel'], prompt: 'The rooftop at night. WOMAN runs for the stairwell door, the wool blanket falling off her shoulders; behind her Daniel half-stands from one knee, the ring box still open in his hand. He wears a camel overcoat over a cream knit sweater.' });
shot('HUB00.2.1', 'final', { set: 'ASTRA_HALLWAY', style: ENV, prompt: 'Shaky point of view down a dark studio hallway at night, harsh ceiling lights flickering, motion blur, the door at the far end.' });
shot('HUB00.3.1', 'herDirect', { outfit: 'Alicia.1', set: 'ASTRA_STUDIO', prompt: 'Night in a dark fashion studio. WOMAN sits on the floor with her back against the closed door, knees up, breathing hard. The studio is dark except for green aurora light pouring through the skylight.' });
shot('HUB00.3.2', 'herDirect', { outfit: 'Alicia.1', prompt: 'Night in the dark studio. WOMAN sits against the door, staring, as a small spark of green-gold light, the size of a fist, peels out of her chest and hovers at eye level in front of her, trailing ribbons of light.' });
shot('HUB00.4.1', 'herDirect', { outfit: 'Alicia.1', prompt: 'Point of view from high inside a stream of light, looking down at a frozen rooftop at night: the woman glows from within, her body cracking into three beams of light pulling in three directions. A bright spark dives from a dark tear in the sky toward her and wraps around the cracks, holding them together. Ethereal, cosmic, golden and aurora green.' });
shot('HUB00.5.1', 'final', { set: 'ASTRA_STUDIO', style: ENV, prompt: 'The studio at night slowly lighting up, warm lamps coming on one by one: clothing racks, a corkboard of photos, three empty portrait frames on the brick wall, a cracked glass panel glowing faintly, aurora through the skylight.' });
shot('HUB00.6.1', 'final', { set: 'ASTRA_STUDIO', style: ENV, prompt: 'The studio at night, cosy lamps on. Three portrait frames on the brick wall, two of them glowing softly. The door is closed, warm light under it.' });
// Daniel: Freshers Formal
shot('D01.1.1', 'her', { outfit: 'Alicia.college1', plate: 'art/cgi/flow/plate.D01.1.1.jpg', guys: ['daniel'], prompt: 'A crowded college dorm hallway on move-in day, cardboard boxes everywhere. WOMAN stands holding an open box full of folded fabric, looking down in surprise; Daniel, in a navy hoodie and jeans, has tripped over a box and sits sprawled at her feet, looking up sheepishly.' });
shot('D01.1.2', 'final', { guys: ['daniel'], prompt: 'A crowded college dorm hallway in warm afternoon light, boxes behind. Close on Daniel, eighteen, in a navy hoodie, looking toward the camera a beat too long, a little dazed, starting to smile.' });
shot('D01.2.1', 'herDirect', { outfit: 'Alicia.college1', set: 'DORM_ROOM', guys: ['gwen'], prompt: 'Evening in a tiny college dorm room with two beds, dresses laid out on them. Gwen, with her blond bob and gold streak and a feather earring, in a sparkly silver slip mini dress, does her makeup at the mirror. WOMAN sits on the other bed staring at her phone, upset.' });
shot('D01.2.2', 'final', { style: PROPS, prompt: 'Close-up of a phone in a dorm room in the evening, the screen showing a blurred, out-of-focus chat app: soft coloured bubble shapes only, no letters at all, fairy lights blurred behind.' });
shot('D01.2.3', 'final', { set: 'DORM_ROOM', guys: ['daniel'], prompt: 'A dorm room door open on the hallway in the evening. Daniel stands in the doorway in a white dress shirt with the sleeves rolled, holding a tie up in one hand, smiling shyly at the camera.' });
shot('D01.2.4', 'final', { set: 'DORM_ROOM', guys: ['gwen'], prompt: 'Evening in the dorm room. Gwen, with her blond bob and gold streak and a feather earring, in a sparkly silver slip mini dress, turns from the closed door toward the camera with her eyebrows up and a delighted, knowing grin.' });
shot('D01.2.5', 'final', { guys: ['daniel'], prompt: 'Evening at the bottom of a dorm stairwell. Daniel, eighteen, in a slightly too-big charcoal suit, looks up at the camera and forgets what he was going to say, lips parted, stunned.' });
shot('D01.2.6', 'final', { guys: ['daniel'], prompt: 'Evening at the bottom of a dorm stairwell. Daniel, eighteen, in a slightly too-big charcoal suit, looks up at the camera with a slow, warm smile.' });
shot('D01.3.1', 'final', { set: 'UNION_HALL', style: ENV.replace('An empty scene: no people, no figures, no mannequins, no faces. ', 'Small distant figures only, no close faces. '), prompt: 'Very wide shot from the back of the hall, everyone small in the distance of a student union hall at night set up for the Freshers Formal: string lights, a bad DJ on a low stage, a bowl of bright red punch, freshmen in cheap formal wear dancing awkwardly. Nobody faces the camera.' });
shot('D01.3.2', 'date', { date: 'D01', set: 'UNION_HALL', guys: ['daniel'], prompt: 'Night at the student union formal, string lights. Daniel, in a slightly too-big charcoal suit, dances badly and doesn\'t care, arms flung out, grinning; WOMAN, beside him, laughs with her hand over her mouth.' });
shot('D01.4.1', 'date', { date: 'D01', set: 'UNION_HALL', guys: ['daniel'], prompt: 'Night at the student union formal; a slow song starts and couples pair off in the soft string light. Daniel, in a slightly too-big charcoal suit, and WOMAN stand awkwardly side by side at the edge of the dance floor, not quite looking at each other.' });
shot('D01.4.2', 'final', { set: 'UNION_HALL', guys: ['daniel'], prompt: 'Night in the student union hall, string lights. A glitch frame: Daniel, six years older, in a camel overcoat over a cream knit sweater, kneels on one knee holding an open ring box, the image cracked with green digital distortion.' });
shot('D01.4.3', 'final', { guys: ['daniel'], prompt: 'Night in a student union hall with string lights blurred behind. Eighteen-year-old Daniel in a slightly too-big charcoal suit looks at the camera, puzzled and concerned.' });
shot('D01.5.1', 'date', { date: 'D01', set: 'CAMPUS_QUAD', guys: ['daniel'], prompt: 'Night on a dark college quad, iron lamp posts. Daniel, in a white shirt and loosened tie, walks beside WOMAN across the lawn path; his charcoal suit jacket is draped over her shoulders on top of her outfit. They walk close, smiling.' });
// Theo: Viral
shot('T01.1.1', 'herDirect', { outfit: 'Alicia.theo1', set: 'DOYLE_KITCHEN', guys: ['connor'], prompt: 'Morning in a warm, cluttered family kitchen in Queens. WOMAN leans at the counter staring at her phone in disbelief; behind her Connor, broad with a buzzcut, in an NYPD sweatshirt, also stares at his phone, jaw tight.' });
shot('T01.1.2', 'herDirect', { style: PROPS, noBody: true, prompt: 'Close-up of a smartphone held over a kitchen counter: the screen shows a social post photo of a huge street mural of the woman\'s face (from the reference sheet: her face, skin tone and hair) painted in glowing green and violet light on a brick wall. No readable text.' });
shot('T01.2.1', 'final', { style: PROPS, prompt: 'A phone buzzing on a warm wooden kitchen counter in the evening, the screen lit with a new message notification (no readable text), a mug beside it.' });
shot('T01.2.2', 'final', { reuse: 'art/cgi/flow/final.T01.2.2.jpg', prompt: 'Close on the phone: a text from Gwen.' });
shot('T01.2.3', 'final', { reuse: 'art/cgi/flow/final.T01.2.3.jpg', guys: ['theo'], prompt: 'Theo at the bar stands up when she walks in. He stares, then grins.' });
shot('T01.3.1', 'date', { date: 'T01', plate: 'art/cgi/flow/plate.T01.3.1.jpg', guys: ['theo'], prompt: 'A small dim Bushwick bar, candles in jars on the table, a record playing, warm amber light. WOMAN and Theo sit together in a worn leather corner booth, angled toward each other, drinks on the table; the woman is seated on the left, Theo on the right, a faint smudge of green paint on his knuckle. Theo wears a vintage open camp-collar shirt over a white tee.' });
shot('T01.3.2', 'herDirect', { set: 'BUSHWICK_BAR', noBody: true, prompt: 'Inside a small dim Bushwick bar with candles and old records: the small TV above the bar shows a news report with a photo of a huge street mural of the woman\'s face (from the reference sheet) glowing green and violet on brick. No people in the bar in frame. No readable text.' });
shot('T01.3.3', 'final', { guys: ['kai'], prompt: 'Close on an old TV mounted on a brick wall above a dim bar, candles and old records blurred below it. On the TV screen: a news shot of a street mural spray-painted on brick, and the painted face in the mural is Kai\'s face with dark purple curls, in green and violet paint, the screen torn by green digital glitch lines. The TV fills the middle of the frame; no real people anywhere. No readable text.' });
shot('T01.4.1', 'dateDirect', { date: 'T01', set: 'BUSHWICK_STREET', prompt: 'An empty Bushwick street at 1 a.m., wet asphalt reflecting streetlights. On a huge brick wall, a half-finished mural of the woman\'s face (her face, skin tone and hair from the reference sheet) glows in green light; a hooded figure in a dark hoodie stands at the top of a ladder against the wall with a spray can. The woman herself walks home alone along the pavement in the foreground, seen from behind at three-quarter angle, looking up at it.' });
shot('T01.4.2', 'herDirect', { set: 'BUSHWICK_STREET', guys: ['theo'], noBody: true, prompt: 'An empty Bushwick street at 1 a.m. Theo on a ladder against a brick wall turns toward the camera, his dark hoodie hood fallen back, a smear of green paint on his cheek, a spray can in his hand, caught. Behind him the half-finished mural is the woman\'s face (from the reference sheet) glowing green.' });
shot('T01.4.3', 'dateDirect', { date: 'T01', set: 'BUSHWICK_STREET', guys: ['theo'], prompt: 'An empty Bushwick street at 1 a.m. In the distance Theo, in a dark hoodie, runs off into the dark laughing, the ladder rocking behind him. The woman stands alone on the wet pavement in the foreground, seen from behind at three-quarter angle, facing the huge glowing green mural of her own face (her face, skin tone and hair from the reference sheet) on the brick wall.' });
// Kai: The Dinner Party
shot('K01.1.1', 'her', { outfit: 'Alicia.kai1', set: 'MAYA_HOUSE', prompt: 'Evening in a warm brownstone dining room, candles, ten guests around a long table laughing. WOMAN stands frozen in the hall doorway on the left, staring at the room.' });
shot('K01.1.2', 'final', { set: 'MAYA_HOUSE', guys: ['maya'], prompt: 'Evening in a warm brownstone dining room. Maya, in her fifties, warm, a silver streak in her long dark wavy hair, in a burgundy blouse, comes through the swinging kitchen door carrying a dish, sees the camera and lights up with joy.' });
shot('K01.1.3', 'final', { style: PROPS, prompt: 'Evening, candlelit dinner table: one empty chair, an untouched place setting, and a small cream place card on the plate with the name KAI written in gold.' });
shot('K01.1.4', 'herDirect', { outfit: 'Alicia.kai1', set: 'MAYA_HOUSE', prompt: 'Evening. WOMAN stands at the tall dining room window, seen from behind, looking out; across the street stands a huge, dark modern house with every window black.' });
shot('K01.2.1', 'final', { guys: ['maya'], prompt: 'Evening in a warm hallway. Maya, in her fifties, a silver streak in her long dark wavy hair, in a burgundy blouse, holds out a thick cream envelope sealed with a gold wax seal toward the camera with both hands, smiling meaningfully. Nothing is written on the envelope.' });
shot('K01.2.2', 'final', { set: 'VELLISTRA_ROOFTOP', guys: ['kai'], prompt: 'A glass-walled rooftop ballroom at night. Kai, dark purple curls, in a midnight-blue tuxedo, stands at the top of a glass staircase beside an older donor; he has stopped mid-sentence and stares toward the camera, quietly undone.' });
shot('K01.3.1', 'final', { set: 'VELLISTRA_ROOFTOP', prompt: 'Wide eye-level shot across a glass rooftop ballroom above Manhattan at night: round candlelit tables with white cloths, a string quartet, elegant donors in black tie seen from a distance, a huge screen on one wall showing slow footage of the sun\'s surface.' });
shot('K01.3.2', 'final', { set: 'VELLISTRA_ROOFTOP', guys: ['daniel'], prompt: 'A glitch frame in the glass rooftop ballroom: among elegant donors in black, Daniel in a camel overcoat over a cream knit stands holding an open ring box, searching the crowd, green digital distortion around him.' });
shot('K01.4.1', 'final', { set: 'VELLISTRA_BALCONY', guys: ['kai'], prompt: 'A quiet glass balcony high above Manhattan at night. Kai, dark purple curls, in a midnight-blue tuxedo with his bow tie loosened, leans on the railing and stares at the camera, the city lights far below.' });
shot('K01.4.2', 'final', { set: 'VELLISTRA_BALCONY', guys: ['kai'], prompt: 'Night on the glass balcony. Kai, in a midnight-blue tuxedo, walks away through the glass doors into the golden ballroom without looking back, seen from behind.' });

// ---- extras (no avatar): establishing shots, portraits, split shards, the title
const ESTAB = {
  ALICIA_APT_BEDROOM: 'Exterior at dawn: a row of red-brick Brooklyn brownstones with stoops and leafy trees, soft pink morning light, one top-floor window lit warm.',
  LITTLE_BEAN: 'Exterior of a small corner cafe in Brooklyn in the morning: a dark green awning, a bay window glowing warm, a bench and bikes outside.',
  ASTRA_STUDIO: 'Exterior of an old red-brick industrial building in Brooklyn converted into design studios, tall factory windows, late morning sun, ivy, a wide steel door.',
  ASTRA_HALLWAY: 'A long narrow hallway in an old Brooklyn industrial building at night, doors along one side, flickering ceiling lights, a door at the far end.',
  BLOOM_TERRACE: 'A Brooklyn rooftop garden at night under an enormous rippling green and violet aurora, strings of fairy lights, the Manhattan skyline glowing beyond.',
  DORM_HALL: 'A college campus on move-in day: old brick dorm buildings, cars with open trunks, cardboard boxes on the lawn, warm late-summer afternoon light.',
  DORM_ROOM: 'An old brick college dorm building at evening, rows of warm lit windows, string lights in some of them.',
  UNION_HALL: 'Exterior of a student union building at night, its tall windows glowing with string lights and coloured party light, a banner-free stone entrance.',
  CAMPUS_QUAD: 'A college quad at night: a wide lawn, paved paths lit by iron lamp posts, old brick buildings with a few lit windows, a clear sky.',
  DOYLE_KITCHEN: 'Exterior of a modest two-storey family house in Queens in the morning: siding, a small porch, a car in the driveway, a warm kitchen window.',
  BUSHWICK_BAR: 'Exterior of a tiny bar on a Bushwick corner at night: a small glowing window, a hand-painted sign without readable letters, brick walls with graffiti.',
  BUSHWICK_STREET: 'An empty Bushwick street at 1 a.m.: wet asphalt reflecting orange sodium street lamps, brick warehouses covered in graffiti, steam rising from a grate.',
  MAYA_HOUSE: 'A brownstone in Brooklyn Heights at evening, warm candlelit windows on the parlour floor, a stoop with potted plants; across the street, a dark modern house.',
  VELLISTRA_ROOFTOP: 'A sleek glass skyscraper in Manhattan at night, its glass-walled top floor glowing gold with a party, the city skyline all around.',
  VELLISTRA_BALCONY: 'A glass balcony at the top of a Manhattan skyscraper at night, golden party light spilling from the doors, the city lights far below.',
};
const EXTRAS = {};
for (const [loc, p] of Object.entries(ESTAB)) EXTRAS[`ESTAB.${loc}`] = { style: ENV, prompt: p, guys: [] };
EXTRAS['PORTRAIT.DANIEL'] = { guys: ['daniel'], prompt: 'Intimate portrait of Daniel in a camel cashmere sweater, warm golden-hour light in a college quad, looking into the camera with a soft knowing smile. Chest-up, romantic.' };
EXTRAS['PORTRAIT.THEO'] = { guys: ['theo'], prompt: 'Intimate portrait of Theo in a salmon linen shirt with rolled sleeves, paint on his fingers, night city lights behind him, looking into the camera with a soft knowing smile. Chest-up, romantic.' };
EXTRAS['PORTRAIT.KAI'] = { guys: ['kai'], prompt: 'Intimate portrait of Kai, dark purple curls, in a midnight-blue suit, the Manhattan skyline at night behind him, looking into the camera with a soft knowing smile. Chest-up, romantic.' };
EXTRAS['SPLIT.DANIEL'] = { guys: ['daniel'], prompt: 'Daniel, a few years younger, laughing freely, his face close to the camera, warm golden college light, a navy hoodie. Nostalgic and golden.' };
EXTRAS['SPLIT.THEO'] = { guys: ['theo'], prompt: 'Night. Theo\'s face close to the camera, his dark hoodie hood half up, a smear of green paint on his cheek, a half grin, a glowing aurora mural blurred behind him.' };
EXTRAS['SPLIT.KAI'] = { guys: ['kai'], prompt: 'Night. Kai\'s face close to the camera, dark purple curls, serious, unreadable, city lights blurred behind him, a midnight-blue suit.' };
EXTRAS['TITLE'] = { guys: [], face: true, set: 'BLOOM_TERRACE', prompt: 'Night. A young woman with long wavy chestnut hair (the face reference) stands alone on the rooftop seen from behind three-quarters, face tilted up to an enormous green and violet aurora filling the sky, hair lifting in the wind, the Brooklyn skyline glittering below. Epic, romantic, luminous.' };
EXTRAS['MODEL.TUT01'] = { guys: [], prompt: 'Full-body fashion reference of exactly one tall fashion model on a plain light-grey studio background, standing in a relaxed three-quarter pose, head to toe in frame, her dark hair in a sleek low bun, face turned slightly away and partly in shadow, wearing only a plain nude-beige slip, barefoot.' };

// ---- helpers
const uuidFile = `${RAW}/uuids.json`;
const uuids = (await exists(uuidFile)) ? JSON.parse(await readFile(uuidFile, 'utf8')) : {};
let saving = Promise.resolve();
async function up(file) {
  if (uuids[file]) return uuids[file];
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=\'min(1536,iw)\':-2', '-q:v', '3', '-f', 'mjpeg', '-'], { maxBuffer: 5e7 });
  const [r] = await runware([{ taskType: 'imageUpload', image: `data:image/jpeg;base64,${buf.toString('base64')}` }]);
  uuids[file] = r.imageUUID;
  saving = saving.then(() => writeFile(uuidFile, JSON.stringify(uuids, null, 1)));
  return r.imageUUID;
}
let cost = 0;
const reviews = (await exists(`${RAW}/review.json`)) ? JSON.parse(await readFile(`${RAW}/review.json`, 'utf8')) : {};
/** Render one image (with an optional review and one retry), keep the raw JPG, and write the webp. */
// every render's recipe (prompt, reference images, size), for the studio's re-roll (scripts/build-studio.mjs)
const recipes = {};
async function render(name, prompt, images, { size = [768, 1376], qa = null, webp = true } = {}) {
  recipes[name] = { prompt, refs: images, size };
  const raw = `${RAW}/${name}.jpg`;
  if (!FORCE && (await exists(raw))) { if (webp) await toWebp(name); return raw; }
  let best = null;
  for (let attempt = 0; attempt < (qa && REVIEW ? 2 : 1); attempt++) {
    const fix = attempt && best?.v?.fix ? `\nImportant: ${best.v.fix}` : attempt ? `\nImportant: avoid these faults: ${best.v.issues.join('; ')}` : '';
    const task = { taskType: 'imageInference', model: MODEL, width: size[0], height: size[1], numberResults: 1, outputFormat: 'JPG', includeCost: true, positivePrompt: (prompt + fix).slice(0, 2900) };
    if (images.length) task.inputs = { referenceImages: await Promise.all(images.map(up)) };
    let r;
    for (let k = 0; ; k++) {
      try { [r] = await runware([task]); break; }
      catch (e) { if (k >= 6) throw e; console.log('retry', name, String(e).slice(0, 90)); await new Promise((ok) => setTimeout(ok, 20000)); }
    }
    cost += Number(r.cost) || 0;
    const tmp = `${RAW}/.try${attempt}.${name}.jpg`;
    await download(r.imageURL, tmp);
    if (!(qa && REVIEW)) { await copyFile(tmp, raw); best = { tmp }; break; }
    const v = await review({ image: tmp, refs: qa.refs, brief: qa.brief, empty: !!qa.empty });
    if (!best || v.score < best.v.score) best = { tmp, v };
    if (v.pass) break;
    console.log('review', name, '|', v.issues.join(' | '));
  }
  await copyFile(best.tmp, raw);
  if (best.v) { reviews[name] = { pass: best.v.pass, issues: best.v.issues, minor: best.v.minor }; saving = saving.then(() => writeFile(`${RAW}/review.json`, JSON.stringify(reviews, null, 1))); }
  if (webp) await toWebp(name);
  console.log('ok', name, best.v ? (best.v.pass ? 'pass' : 'FLAGGED') : '');
  return raw;
}
async function toWebp(name, w = 720) {
  const out = `${MEDIA}/${name}.webp`;
  if (!FORCE && (await exists(out))) return;
  const tmp = `${RAW}/.tmp.${name}.webp`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${RAW}/${name}.jpg`, '-vf', `scale=${w}:-2`, '-c:v', 'libwebp', '-quality', '72', tmp]);
  await copyFile(tmp, out);
  execFileSync('rm', ['-f', tmp]);
}
const want = (code) => !ONLY || ONLY.some((o) => code === o || code.startsWith(`${o}.`));
async function pool(jobs) {
  const q = [...jobs]; const failed = [];
  await Promise.all(Array.from({ length: CONC }, async () => { while (q.length) { const j = q.shift(); try { await j(); } catch (e) { failed.push(String(e).slice(0, 200)); console.error('FAIL', String(e).slice(0, 300)); } } }));
  if (failed.length) process.exitCode = 1;
}
const guyRefs = (guys, start) => {
  const images = []; const notes = []; const refs = [];
  for (const g of guys) {
    images.push(SHEET[g]); refs.push({ name: NAME[g], path: SHEET[g] });
    notes.push(`Image ${start + images.length} is ${NAME[g]}'s character sheet: keep ${g.startsWith('maya') || g === 'gwen' ? 'her' : 'his'} face, hair and build exactly (ignore the sheet clothes; dress ${g.startsWith('maya') || g === 'gwen' ? 'her' : 'him'} as described).`);
  }
  return { images, notes, refs };
};
const outfitFile = (id, av) => `${RAW}/OUTFIT.${id}.${av}.jpg`;
const dlookFile = (date, av) => `${RAW}/DLOOK.${date}.${av}.jpg`;
const plateFile = (code) => `${RAW}/PLATE.${code}.jpg`;
/** The picture of what she wears in a scene, for one avatar. */
const herLook = (s, av) => (s.date ? dlookFile(s.date, av) : s.outfit === 'Alicia.2' ? null : outfitFile(s.outfit, av));
const herClothes = (s, av) => (s.date ? DLOOK[s.date].desc : s.outfit === 'Alicia.2' ? EVERYDAY[av] : OUTFIT[s.outfit]);

// ---- 1. refs: clay sets for new locations, outfit refs and default date looks per avatar
if (STEPS.includes('refs')) {
  const jobs = [];
  for (const [loc, d] of Object.entries(NEW_CLAY)) jobs.push(() => render(`CLAY.${loc}`, `${d}. Portrait composition, eye-level camera. Everything in the scene is untextured matte light-grey clay, like an unpainted 3D architectural model; even the sky and city are grey clay. Soft even studio light. No people, no text.`, [], { webp: false }));
  for (const av of AVATARS) {
    for (const [id, desc] of Object.entries(OUTFIT)) jobs.push(() => render(`OUTFIT.${id}.${av}`, LOOK_SPEC(av, desc), [avSheet(av)], { webp: false }));
    for (const [date, L] of Object.entries(DLOOK)) jobs.push(async () => {
      const grid = `${RAW}/grid.${date}.jpg`;
      if (!(await exists(grid))) execFileSync('ffmpeg', ['-v', 'error', '-y', ...L.items.flatMap((i) => ['-i', `art/raw/ITEM.${i}.jpg`]), '-filter_complex', '[0]scale=512:512[a];[1]scale=512:512[b];[2]scale=512:512[c];[3]scale=512:512[d];[a][b][c][d]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0', '-q:v', '3', grid]);
      await render(`DLOOK.${date}.${av}`, `${LOOK_SPEC(av, L.desc)}\nImage 2 shows the four clothing item cards: dress them all on her together, matching each item's colour, material and shape exactly.`, [avSheet(av), grid], { webp: false });
    });
  }
  await pool(jobs);
}

// ---- 2. story shots
const avatarCodes = new Set();
const swaps = {};
if (STEPS.includes('shots')) {
  const plates = []; const later = [];
  for (const [code, s] of Object.entries(S)) {
    if (!want(code)) continue;
    const her = s.kind === 'her' || s.kind === 'date';
    if (s.kind === 'final') {
      plates.push(async () => {
        if (s.reuse) { await copyFile(s.reuse, `${RAW}/${code}.jpg`); await toWebp(code); return; }
        const images = []; const notes = [];
        if (s.set) { images.push(setOf(s.set)); notes.push(`Image 1 is the grey clay set: keep its layout, architecture and camera, and give every surface real materials, colour and light.`); }
        if (s.face) { images.push('art/cgi/refs/alicia.jpg'); notes.push(`Image ${images.length} is the face reference for the girl or woman described.`); }
        const g = guyRefs(s.guys, images.length); images.push(...g.images); notes.push(...g.notes);
        const prompt = `${s.style ?? STYLE}\nScene: ${s.prompt}\n${notes.join(' ')}`;
        await render(code, prompt, images, { qa: { refs: g.refs, brief: s.prompt, empty: s.style === ENV || s.style === PROPS } });
      });
      continue;
    }
    AVATARS.forEach((av) => avatarCodes.add(code));
    if (her) {
      // the plate: the finished scene with a grey mannequin in her place
      plates.push(async () => {
        if (s.plate) { if (!(await exists(plateFile(code)))) await copyFile(s.plate, plateFile(code)); }
        else {
          const images = []; const notes = [];
          if (s.set) { images.push(setOf(s.set)); notes.push('Image 1 is the grey clay set: keep its layout, architecture and camera, and give every surface real materials, colour and light.'); }
          const g = guyRefs(s.guys, images.length); images.push(...g.images); notes.push(...g.notes);
          const text = s.prompt.replace('WOMAN', 'a grey clay mannequin standing in for the woman');
          await render(`PLATE.${code}`, `${STYLE}\nScene: ${text}\nThe woman is ${MANNEQUIN}. Everyone and everything else is fully finished.\n${notes.join(' ')}`, images, { webp: false });
        }
        for (const av of AVATARS) later.push(async () => {
          const look = herLook(s, av);
          const images = [plateFile(code), avSheet(av), ...(look ? [look] : [])];
          const clothes = look ? `wearing exactly the outfit shown in image 3 (${herClothes(s, av)}), not the clothes in image 2` : `wearing exactly the outfit in image 2 (${EVERYDAY[av]})`;
          const g = guyRefs(s.guys, images.length); images.push(...g.images);
          const prompt = `${STYLE}
Image 1 is a finished scene in which a grey clay mannequin stands in for a woman. Replace the mannequin with the woman in image 2: the same face, skin tone, eyes and exact hairstyle, ${clothes}. Put her exactly where the mannequin is, with the same pose, gesture, scale and direction, lit by the scene's own light. Keep everything else in image 1 the same: the camera, the set, the light and every other person. No grey mannequin and no mannequin stand may remain.
Scene: ${s.prompt.replace('WOMAN', 'The woman')}
${g.images.map((_, k) => `Image ${images.length - g.images.length + k + 1} is ${NAME[s.guys[k]]}'s character sheet, only to keep ${s.guys[k] === 'gwen' ? 'her' : 'his'} face right; leave ${s.guys[k] === 'gwen' ? 'her' : 'him'} as in image 1.`).join(' ')}`;
          await render(`${code}.${av}`, prompt, images, { qa: { refs: [{ name: 'the woman', path: avSheet(av) }, ...g.refs], brief: s.prompt.replace('WOMAN', 'The woman') } });
        });
      });
      if (s.kind === 'date') swaps[code] = { kind: 'plate', plate: `live/PLATE.${code}.jpg`, guys: s.guys, scene: s.prompt.replace('WOMAN', 'The woman') };
    } else {
      // rendered per avatar
      for (const av of AVATARS) later.push(async () => {
        const images = []; const notes = [];
        if (s.set) { images.push(setOf(s.set)); notes.push('Image 1 is the grey clay set: keep its layout, architecture and camera, and give every surface real materials, colour and light.'); }
        // a single full-length picture of her in this scene's clothes (a multi-view sheet makes Klein draw a collage)
        const look = s.noBody ? null : (herLook(s, av) ?? `art/cgi/flow/hero.${av}.jpg`);
        if (look) { images.push(look); notes.push(`Image ${images.length} is the woman, dressed as she is in this scene (${herClothes(s, av)}): keep her face, skin tone, eyes, exact hairstyle and clothes.`); }
        else { images.push(avSheet(av)); notes.push(`Image ${images.length} is the woman's character sheet: keep her face, skin tone, eyes and exact hairstyle.`); }
        const g = guyRefs(s.guys, images.length); images.push(...g.images); notes.push(...g.notes);
        await render(`${code}.${av}`, `${s.style ?? STYLE}\nScene: ${s.prompt.replace('WOMAN', 'the woman')}\nOne single picture (never a collage, split panels or a character sheet). Exactly the people described, each shown once.\n${notes.join(' ')}`, images, { qa: { refs: [{ name: 'the woman', path: avSheet(av) }, ...g.refs], brief: s.prompt } });
      });
      if (s.kind === 'dateDirect') swaps[code] = { kind: 'edit', base: `live/BASE.${code}.{avatar}.jpg`, guys: s.guys, scene: s.prompt };
    }
  }
  await pool(plates);
  await pool(later);
}

// ---- 3. extras, styling bases and reveal fallbacks
if (STEPS.includes('extras')) {
  const jobs = [];
  for (const [code, s] of Object.entries(EXTRAS)) if (want(code)) jobs.push(async () => {
    const images = []; const notes = [];
    if (s.set) { images.push(setOf(s.set)); notes.push('Image 1 is the grey clay set: keep its layout, architecture and camera, and give every surface real materials, colour and light.'); }
    if (s.face) { images.push('art/cgi/refs/alicia.jpg'); notes.push(`Image ${images.length} is the face reference for the woman.`); }
    const g = guyRefs(s.guys, images.length); images.push(...g.images); notes.push(...g.notes);
    await render(code, `${s.style ?? STYLE}\nScene: ${s.prompt}\n${notes.join(' ')}`, images, { qa: s.style ? null : { refs: g.refs, brief: s.prompt } });
  });
  await pool(jobs);
  // styling bases (her in her everyday clothes on the grey studio sweep) and reveal fallbacks (the default look)
  for (const av of AVATARS) for (const date of Object.keys(DLOOK)) {
    await copyFile(`art/cgi/flow/hero.${av}.jpg`, `${RAW}/LOOK.${date}.${av}.jpg`); await toWebp(`LOOK.${date}.${av}`);
    await copyFile(dlookFile(date, av), `${RAW}/REVEAL.${date}.${av}.jpg`); await toWebp(`REVEAL.${date}.${av}`);
    avatarCodes.add(`LOOK.${date}`); avatarCodes.add(`REVEAL.${date}`);
  }
  await copyFile(`${RAW}/MODEL.TUT01.jpg`, `${RAW}/LOOK.TUT01.jpg`); await toWebp('LOOK.TUT01');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${RAW}/MODEL.TUT01.jpg`, '-vf', 'scale=1280:-2', '-q:v', '4', `${LIVE}/avatar.model.jpg`]);
}

// ---- 4. memories: commons are POV photos of him; rares and legendaries are 5-beat scenes
if (STEPS.includes('memories')) {
  const items = JSON.parse(await readFile('content/cgi/items.json', 'utf8'));
  const memories = JSON.parse(await readFile('content/memories.json', 'utf8'));
  const GUY = { DANIEL: 'daniel', THEO: 'theo', KAI: 'kai' };
  // face-only crops of the sheets: the full sheet makes him wear its plain grey tee in every memory
  const face = (g) => `${RAW}/FACE.${g}.jpg`;
  const faceNote = (g, n = 1) => `Image ${n} is ${NAME[g]}'s face: keep his face and hair exactly; ignore the grey tee in it.`;
  const WEARS = { daniel: 'dressed for the moment in his own warm classic style (knit sweaters, camel coats, oxford shirts), never a plain grey t-shirt', theo: 'dressed for the moment in his own artsy style (loose linen shirts, paint-flecked hoodies, vintage jackets), never a plain grey t-shirt', kai: 'dressed for the moment in his own sleek dark style (black turtlenecks, tailored dark jackets, crisp shirts), never a plain grey t-shirt' };
  const jobs = [];
  for (const it of items.filter((i) => i.rarity === 'common' && i.memory)) if (want(`MEM.${it.id}`)) jobs.push(() => {
    const g = GUY[it.guy];
    return render(`MEM.${it.id}`, `${STYLE}\nScene: First-person point-of-view moment, as if seen through his girlfriend's eyes (her face is never shown; at most her hands): ${it.memory.replace(/\byou\b/g, 'her').replace(/\byour\b/g, 'her')}. The man is ${NAME[g]} (image 1), ${WEARS[g]}. Candid, intimate, nostalgic.\n${faceNote(g)}`, [face(g)], { size: [768, 768] });
  });
  for (const [id, mem] of Object.entries(memories)) {
    if (!items.find((i) => i.id === id)?.memory) continue;
    const g = GUY[mem.guy];
    mem.beats.forEach((b, k) => {
      const code = `MEM.${id}.${k + 1}`;
      if (!want(code)) return;
      const base = `${STYLE}\nScene: ${b.img} The man is ${NAME[g]}, ${WEARS[g]}. One single picture, never a collage or split panels.`;
      if (!b.her) jobs.push(() => render(code, `${base} Point of view shot; the woman whose eyes we see through is never shown.\n${faceNote(g)}`, [face(g)]));
      else {
        avatarCodes.add(code);
        for (const av of AVATARS) jobs.push(() => render(`${code}.${av}`, `${base}\nImage 1 shows the woman: keep her face, skin tone, eyes and exact hairstyle (braids stay braids), but dress her as the moment needs, not in the clothes in image 1. ${faceNote(g, 2)}`, [`art/cgi/flow/hero.${av}.jpg`, face(g)]));
      }
    });
  }
  await pool(jobs);
}

// ---- outputs for the game and the worker
await saving;
const codesFile = 'content/cgi/avatar-codes.json';
const prev = JSON.parse(await readFile(codesFile, 'utf8').catch(() => '[]'));
const all = new Set([...prev, ...avatarCodes]);
// every per-avatar shot in the table, whichever steps ran
for (const [code, s] of Object.entries(S)) if (s.kind !== 'final') all.add(code);
await writeFile(codesFile, JSON.stringify([...all].sort(), null, 1));
if (STEPS.includes('shots') && !ONLY) {
  for (const av of AVATARS) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', avSheet(av), '-vf', 'scale=1280:-2', '-q:v', '4', `${LIVE}/avatar.${av}.jpg`]);
  for (const [g, f] of Object.entries(SHEET)) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', f, '-vf', 'scale=1280:-2', '-q:v', '4', `${LIVE}/sheet.${g}.jpg`]);
  for (const [code, sw] of Object.entries(swaps)) {
    if (sw.kind === 'plate') execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', plateFile(code), '-vf', 'scale=768:-2', '-q:v', '4', `${LIVE}/PLATE.${code}.jpg`]);
    else for (const av of AVATARS) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${RAW}/${code}.${av}.jpg`, '-vf', 'scale=768:-2', '-q:v', '4', `${LIVE}/BASE.${code}.${av}.jpg`]);
  }
  await writeFile(`${LIVE}/swaps.json`, JSON.stringify({ style: STYLE, swaps }, null, 1));
}
// keep the recipes of everything this run touched (a run of all steps with nothing to render costs nothing)
const recipeFile = `${RAW}/recipes.json`;
const allRecipes = { ...JSON.parse(await readFile(recipeFile, 'utf8').catch(() => '{}')), ...recipes };
await writeFile(recipeFile, JSON.stringify(allRecipes, null, 1));
console.log(`image cost: ${cost.toFixed(4)}${REVIEW ? ` · review cost: ${reviewCost().toFixed(4)}` : ''}`);
