// Shot lists for the Nano Banana 2 rebuild (scripts/gen-nb.mjs), after OP00 and the K01 plates in that file.
// House order (docs/image-rules.md): the shot first (framing, action, who, what they wear), then the light, then
// style, then which reference is whom. Only the outfit of the person being styled on a date is ever clay.
import { readFileSync } from 'node:fs';

const REF = 'art/cgi/refs';
// what she wears, scene by scene (the same for every avatar), and the default date looks
const HER = {
  evening: 'a cream cable-knit sweater dress under a long camel wool coat',
  college: 'an oversized heather-grey college hoodie and black leggings, her hair tied up loosely',
  formal: 'an oatmeal knit midi dress, tan loafers and a camel wool coat',
  theo: 'an oversized oatmeal cardigan over a navy-and-white striped Breton tee and wide-leg jeans',
  tDate: 'a blush linen sundress, white sneakers, a canvas tote bag and a denim jacket',
  kai: 'a deep emerald-green silk wrap dress and small gold earrings',
  kDate: 'a black slip dress, black strappy heels, a black clutch and a black blazer',
};
const EVERYDAY = {
  alicia: 'a cream fine-knit sweater tucked into straight blue jeans and white sneakers',
  nia: 'a light-wash denim jacket over a plain white tee, black skinny jeans and black ankle boots',
  rose: 'a soft sage cardigan over a white camisole, a pleated cream midi skirt and brown loafers',
};
const DAN = {
  main: 'a camel overcoat over a cream knit sweater',
  hoodie: 'a faded grey hoodie, dark jeans and white sneakers',
  date: 'a grey crewneck sweater, charcoal suit trousers, black oxfords and a navy blazer',
};
const THEO_DATE = 'a vintage open camp-collar shirt over a white tee';
const KAI_TUX = 'a midnight-blue tuxedo with a white shirt and a navy bow tie';
const YOUNG = (who) => `match ${who === 'her' ? 'her' : 'his'} face, hair and build, as ${who === 'her' ? 'she looks' : 'he looks'} at eighteen. The clothes are as described above, not as in this image`;

export function define({ shot, set }) {
  const her = { id: 'alicia', face: true };
  const herBack = { id: 'alicia', face: false };
  const dan = { id: 'daniel', face: true };
  const dan18 = { id: 'daniel', face: true, note: YOUNG('him') };
  const her18 = { id: 'alicia', face: true, note: YOUNG('her') };

  // ---- HUB00: back on the rooftop, then the studio
  set('HUB00');
  shot('HUB00.1.1', {
    loc: 'BLOOM_TERRACE', prev: 'OP00.7.3', who: [dan],
    shot: `The same low-angle shot as image 1: Daniel still down on one knee on the gravel holding the open ring box, now worried, looking up toward the camera. He wears ${DAN.main}. The aurora in the sky behind him is fading.`,
    light: 'Night, the last green glow of the aurora, string lights overhead.',
  });
  shot('HUB00.1.2.alicia', {
    av: true, loc: 'BLOOM_TERRACE', who: [herBack, dan],
    shot: `Medium wide shot of the rooftop garden at night, every plant, flower, wall and string light fully real. Alicia runs away from the camera toward the stairwell door on the right, seen from behind in three-quarter view, the wool blanket slipping off her shoulders; she wears ${HER.evening}. Behind her on the left, Daniel half-stands from one knee, the ring box still open in his hand, staring after her. He wears ${DAN.main}.`,
    light: 'Night, fading aurora and warm string lights.',
  });
  shot('HUB00.2.1', {
    loc: 'ASTRA_HALLWAY',
    shot: 'Shaky point-of-view shot running down the dark studio hallway at night, the ceiling lights flickering, motion blur, the door at the far end. No people.',
    light: 'Night, harsh flickering ceiling light.',
  });
  shot('HUB00.3.1.alicia', {
    av: true, loc: 'ASTRA_STUDIO', who: [her],
    shot: `Medium shot of Alicia sitting on the floor of her dark studio with her back against the closed door, knees pulled up, breathing hard, eyes wide. She wears ${HER.evening}.`,
    light: 'Night: the studio is dark except for green aurora light pouring through the skylight.',
  });
  shot('HUB00.3.2.alicia', {
    av: true, loc: 'ASTRA_STUDIO', who: [her],
    shot: `Medium close-up of Alicia sitting against the door, staring in shock as a small spark of green-gold light, the size of a fist, peels out of her chest and hovers at eye level in front of her, trailing ribbons of light. She wears ${HER.evening}.`,
    light: 'Night in the dark studio, lit by the glowing spark.',
  });
  shot('HUB00.4.1.alicia', {
    av: true, loc: 'BLOOM_TERRACE', who: [herBack],
    shot: `Point of view from high above, inside a stream of light, looking down at the frozen rooftop garden at night: Alicia stands small in the middle of the frame, glowing from within, her body cracking into three beams of light that pull in three directions. A bright spark dives from a dark tear in the sky toward her and wraps around the cracks, holding them together. She wears ${HER.evening}.`,
    light: 'Ethereal and cosmic: golden light and aurora green.',
  });
  shot('HUB00.5.1', {
    loc: 'ASTRA_STUDIO',
    shot: 'Wide shot of the studio as warm lamps come on one by one: clothing racks, a corkboard of photos and sketches, three empty gilt portrait frames in a row on the brick wall, a tall cracked glass panel glowing faintly. No people.',
    light: 'Night: warm lamps waking up, aurora through the skylight.',
  });
  shot('HUB00.6.1', {
    loc: 'ASTRA_STUDIO', prev: 'HUB00.5.1',
    shot: 'The same shot as image 1, cosy lamps on. Two of the three portrait frames on the brick wall now glow softly. The studio door is closed, with warm light under it. No people.',
    light: 'Night, cosy lamp light.',
  });

  // ---- D01: six years ago. Her date with Daniel, and this time she styles him
  set('D01');
  shot('D01.1.1.alicia', {
    av: true, loc: 'DORM_HALL', who: [her18, dan18],
    shot: `A crowded college dorm hallway on move-in day, cardboard boxes everywhere. Alicia, eighteen, stands holding a box of fabric, looking down in surprise; she wears ${HER.college}. Daniel, eighteen, has tripped over a box and landed sprawled on the floor at her feet, looking up at her sheepishly; he wears ${DAN.hoodie}.`,
    light: 'Warm late-summer afternoon light through the window at the end of the hall.',
  });
  shot('D01.1.2', {
    loc: 'DORM_HALL', who: [dan18],
    shot: `Close-up of Daniel, eighteen, getting up from the hallway floor, looking toward the camera a beat too long, a little dazed, starting to smile. He wears ${DAN.hoodie}. Boxes blurred behind him.`,
    light: 'Warm afternoon light.',
  });
  shot('D01.2.1.alicia', {
    av: true, loc: 'DORM_ROOM', who: [her18, { id: 'gwen', face: true }],
    shot: `A tiny college dorm room with two beds, dresses laid out on them. On the left, Gwen (blond bob with a gold streak, a feather earring) does her makeup at the mirror in a sparkly silver slip mini dress. On the right, Alicia, eighteen, sits on the other bed staring at her phone, upset; she wears ${HER.college}.`,
    light: 'Evening: fairy lights and a warm desk lamp.',
  });
  shot('D01.2.2', { words: true,
    loc: 'DORM_ROOM',
    shot: 'Extreme close-up of a phone held in a hand in a dorm room, the screen showing a messaging app with one new message from a contact named "Tyler" that reads: "cant make it tonight sorry babe". No other text on the screen.',
    light: 'Evening, fairy lights blurred behind.',
  });
  shot('D01.2.3', {
    loc: 'DORM_ROOM', who: [dan18],
    shot: `Medium shot from inside the dorm room toward the open door: Daniel, eighteen, stands in the doorway holding up a tie in one hand, smiling shyly toward the camera. He wears ${DAN.hoodie}.`,
    light: 'Evening, warm room light, the hallway light behind him.',
  });
  shot('D01.2.4', {
    loc: 'DORM_ROOM', who: [{ id: 'gwen', face: true }],
    shot: 'Medium shot of Gwen (blond bob with a gold streak, a feather earring) in a sparkly silver slip mini dress, turning from the closed door toward the camera with her eyebrows up and a delighted, knowing grin.',
    light: 'Evening, fairy lights.',
  });
  shot('D01.2.7', {
    loc: 'DORM_ROOM', prev: 'D01.2.3', who: [dan18],
    shot: `The same shot as image 1: Daniel is back in the doorway, holding the tie up like evidence, with a sheepish, hopeful grin. He wears ${DAN.hoodie}.`,
    light: 'Evening, warm room light.',
  });
  shot('LOOK.D01', {
    loc: 'DORM_ROOM', who: [dan18],
    shot: `Full-length shot of Daniel, eighteen, head to toe in frame, standing in the middle of the dorm room in a relaxed pose, hands in his hoodie pocket, a slightly nervous smile toward the camera. He wears ${DAN.hoodie}.`,
    light: 'Evening, warm room light.',
  });
  shot('REVEAL.D01', {
    who: [dan18],
    shot: `Full-body fashion reference of exactly one young man, Daniel, eighteen, on a plain light-grey studio background, standing in a relaxed three-quarter pose, head to toe in frame, a shy smile. He wears ${DAN.date}.`,
    light: 'Soft even studio light.',
  });
  shot('D01.2.5', {
    loc: 'DORM_HALL', who: [dan18],
    shot: `Medium full-length shot of exactly one person, Daniel, eighteen, standing alone at the bottom of the dorm stairwell, standing up straighter, surprised and pleased with how he looks, glancing down at his own outfit and then up at the camera. He wears ${DAN.date}. No mirror and no reflection of him in the shot.`,
    light: 'Evening, warm stairwell light.',
  });
  shot('D01.2.6', {
    loc: 'DORM_HALL', prev: 'D01.2.5', who: [dan18],
    shot: `The same shot as image 1: Daniel tugs at his collar, smiling warmly at the camera. He wears ${DAN.date}.`,
    light: 'Evening, warm stairwell light.',
  });
  shot('D01.3.1', {
    loc: 'UNION_HALL',
    shot: 'Very wide shot from the back of the student union hall set up for the Freshers Formal: string lights, a bad DJ on a low stage, a bowl of bright red punch, freshmen in cheap formal wear dancing awkwardly, everyone small in the distance and nobody facing the camera.',
    light: 'Night: string lights and coloured party light.',
  });
  shot('D01.3.2.alicia', {
    av: true, loc: 'UNION_HALL', who: [her18, dan18],
    shot: `Medium two-shot on the dance floor: Daniel, eighteen, dances badly and doesn't care, arms flung out, grinning; he wears ${DAN.date}. Beside him Alicia, eighteen, laughs with her hand over her mouth; she wears ${HER.formal}.`,
    light: 'Night: string lights and coloured party light.',
  });
  shot('D01.4.1.alicia', {
    av: true, loc: 'UNION_HALL', who: [her18, dan18],
    shot: `A slow song starts and couples pair off in the soft string light. Daniel and Alicia, both eighteen, stand awkwardly side by side at the edge of the dance floor, not quite looking at each other, full length. He wears ${DAN.date}; she wears ${HER.formal}.`,
    light: 'Night: soft string light, the room dimmed for the slow song.',
  });
  shot('D01.4.2', {
    loc: 'UNION_HALL', who: [dan],
    shot: `A glitch frame in the student union hall: Daniel, six years older, kneels on one knee holding an open ring box, looking up toward the camera; he wears ${DAN.main}. The picture is cracked with green digital distortion.`,
    light: 'Night, string lights, green glitch light.',
  });
  shot('D01.4.3', {
    loc: 'UNION_HALL', who: [dan18],
    shot: `Close-up of Daniel, eighteen, looking at the camera, puzzled and concerned. He wears ${DAN.date}. String lights blurred behind him.`,
    light: 'Night, soft string light.',
  });
  shot('D01.5.1.alicia', {
    av: true, loc: 'CAMPUS_QUAD', who: [her18, dan18],
    shot: `Medium wide shot of Daniel and Alicia, both eighteen, walking close together toward the camera along a path across the dark quad, smiling. Daniel is in his shirtsleeves: a grey crewneck sweater and charcoal suit trousers, no jacket, because he has draped his navy blazer around Alicia's shoulders. Under the navy blazer she wears an oatmeal knit midi dress and tan loafers.`,
    light: 'Night: iron lamp posts, warm pools of light, a clear starry sky with no aurora.',
  });

  // ---- T01: the Doyle house, the bar, the mural
  set('T01');
  shot('T01.1.1.alicia', {
    av: true, loc: 'DOYLE_KITCHEN', who: [her, { id: 'connor', face: true }],
    shot: `A warm, cluttered family kitchen in Queens. In the foreground Alicia leans on the counter staring at her phone in disbelief; she wears ${HER.theo}. Behind her Connor, broad with a buzzcut, in an NYPD sweatshirt, also stares at his phone, jaw tight.`,
    light: 'Morning sun through the kitchen window.',
  });
  shot('T01.1.2.alicia', { words: true,
    av: true, painted: true, loc: 'DOYLE_KITCHEN', who: [{ id: 'alicia', face: true, note: "the face painted in the mural is hers: match her face, skin tone and hair, painted in light" }],
    shot: 'Close-up of a smartphone lying on the kitchen counter, its screen showing a social media post: a photo of a huge street mural of Alicia\'s face painted in glowing green and violet light on a brick wall. The username on the post is "LUMEN". No other text on the screen. No people and no hands in the shot.',
    light: 'Morning light on the counter.',
  });
  shot('T01.2.1', { words: true,
    loc: 'DOYLE_KITCHEN',
    shot: 'Extreme close-up of an iPhone with a notch held in a hand, showing a messaging app with a new message from a contact named "Gwen" that reads: "I\'ve got a date for you. His name\'s Theo. Seriously divine. Wear something pretty." No other text on the screen.',
    light: 'Evening, warm kitchen light.',
  });
  shot('T01.2.2.alicia', {
    av: true, loc: 'DOYLE_KITCHEN', who: [her],
    shot: `Extreme close-up of Alicia's face, with her long wavy chestnut hair, as she frowns nervously down at her phone. She wears ${HER.theo}.`,
    light: 'Morning light in the kitchen.',
  });
  shot('T01.2.3', {
    loc: 'BUSHWICK_BAR', who: [{ id: 'theo', face: true }],
    shot: `Medium shot from the doorway of the small bar: Theo gets up from his bar stool as he sees the camera, staring, then grinning. He wears ${THEO_DATE}.`,
    light: 'Night: warm amber bar light, candles in jars.',
  });
  shot('REVEAL.T01.alicia', {
    av: true, who: [her],
    shot: `Full-body fashion reference of exactly one woman, Alicia, on a plain light-grey studio background, standing in a relaxed three-quarter pose, head to toe in frame, a small confident smile. She wears ${HER.tDate}.`,
    light: 'Soft even studio light.',
  });
  shot('T01.3.1.alicia', {
    av: true, loc: 'BUSHWICK_BAR', who: [her, { id: 'theo', face: true }],
    shot: `Medium two-shot in the worn leather corner booth of the small dim bar: Alicia on the left and Theo on the right sit angled toward each other, drinks on the table, candles in jars, a record playing behind the bar. A faint smudge of green paint on Theo's knuckle. She wears ${HER.tDate}; he wears ${THEO_DATE}.`,
    light: 'Night: warm amber candlelight.',
  });
  shot('T01.3.2.alicia', {
    av: true, painted: true, loc: 'BUSHWICK_BAR', who: [{ id: 'alicia', face: true, note: 'the face painted in the mural on the TV is hers: match her face, skin tone and hair, painted in light' }],
    shot: "Medium shot of the small TV above the bar: it shows a news report with a photo of a huge street mural of Alicia's face glowing green and violet on brick. No people in the bar in frame. No captions or words on the TV.",
    light: 'Night: dim amber bar light, the TV glow.',
  });
  shot('T01.3.3', {
    loc: 'BUSHWICK_BAR', who: [{ id: 'kai', face: true, note: 'the face painted in the mural on the TV is his: match his face and dark purple curls, in green and violet paint' }],
    shot: "Close-up of the old TV on the brick wall above the bar, candles and records blurred below it. On the screen, a news shot of a street mural spray-painted on brick: the painted face is Kai's, with dark purple curls, in green and violet paint, the screen torn by green digital glitch lines. No real people anywhere. No captions or words on the TV.",
    light: 'Night: dim amber light, green glitch light from the TV.',
  });
  shot('T01.4.1.alicia', {
    av: true, painted: 'both', loc: 'BUSHWICK_STREET', who: [{ id: 'alicia', face: false, note: "two things: the face painted in the mural is hers (match her face, skin tone and hair in paint), and the woman walking is her, seen from behind (match her hair colour, hairstyle, build and skin tone). Her clothes are as described above, not as in this image" }],
    shot: `Wide shot of an empty Bushwick street at 1 a.m., wet asphalt reflecting the streetlights. On a huge brick wall, a half-finished mural of Alicia's face glows in green light; a hooded figure in a dark hoodie stands at the top of a ladder against the wall with a spray can, face hidden. In the foreground Alicia walks home alone along the pavement, seen from behind in three-quarter view; she wears ${HER.tDate}.`,
    light: 'Night: orange sodium street lamps and the green glow of the mural.',
  });
  shot('T01.4.2.alicia', {
    av: true, painted: true, loc: 'BUSHWICK_STREET', who: [{ id: 'theo', face: true }, { id: 'alicia', face: true, note: 'the face painted in the mural behind him is hers: match her face, skin tone and hair, painted in light' }],
    shot: "Medium shot of Theo at the top of a ladder against a brick wall, turning toward the camera, caught: his dark hoodie hood has fallen back, a smear of green paint on his cheek, a spray can in his hand. Behind him the half-finished mural of Alicia's face, with her long wavy chestnut hair and her features, glows green.",
    light: 'Night: street lamps and the green glow of the mural.',
  });
  shot('T01.4.3.alicia', {
    av: true, painted: 'both', loc: 'BUSHWICK_STREET', who: [{ id: 'theo', face: false }, { id: 'alicia', face: false, note: "two things: the face painted in the mural is hers (match her face, skin tone and hair in paint), and the woman standing is her, seen from behind (match her hair colour, hairstyle, build and skin tone). Her clothes are as described above, not as in this image" }],
    shot: `Wide shot of the empty street at 1 a.m.: in the foreground Alicia stands alone on the wet pavement, seen from behind, facing the huge glowing green mural of her own face on the brick wall; she wears ${HER.tDate}. In the distance Theo, in a dark hoodie, runs off into the dark, laughing, seen from behind, the ladder rocking behind him.`,
    light: 'Night: orange street lamps, the green glow of the mural.',
  });

  // ---- K01: Mom's house, then the gala
  set('K01');
  shot('K01.1.1.alicia', {
    av: true, loc: 'MAYA_HOUSE', who: [her],
    shot: `A warm brownstone dining room: ten guests around a long candlelit table, laughing. Alicia stands frozen in the hall doorway on the left, staring at the room; she wears ${HER.kai}.`,
    light: 'Evening: candlelight and warm lamps.',
  });
  shot('K01.1.2', {
    loc: 'MAYA_HOUSE', who: [{ id: 'maya', face: true }],
    shot: 'Medium shot of Maya, in her fifties, warm, a silver streak in her long dark wavy hair, in a burgundy blouse, coming through the swinging kitchen door carrying a dish; she sees the camera and lights up with joy.',
    light: 'Evening: warm candlelit dining room.',
  });
  shot('K01.1.3', { words: true,
    loc: 'MAYA_HOUSE',
    shot: 'Close-up looking down at an untouched place setting at the candlelit dinner table, in front of one empty chair: on the white plate stands a folded cream place card, facing the camera and filling the middle of the frame, with the name "KAI" in large gold capital letters. No other text. No people.',
    light: 'Evening candlelight.',
  });
  shot('K01.1.4.alicia', {
    av: true, loc: 'MAYA_HOUSE', who: [herBack],
    shot: `Medium shot of Alicia standing at the tall dining room window, seen from behind, looking out and away from the camera; she wears ${HER.kai}. Across the quiet residential Connecticut street stands a huge, dark modern mansion with every window black.`,
    light: 'Evening: warm room light inside, blue dusk outside.',
  });
  shot('K01.2.1', { words: true,
    loc: 'MAYA_HOUSE', who: [{ id: 'maya', face: true }],
    shot: 'Medium shot of Maya, in her fifties, a silver streak in her long dark wavy hair, in a burgundy blouse, in the warm hallway, holding out a thick cream envelope toward the camera with both hands, smiling meaningfully. The envelope reads "THE VELLISTRA GALA" in gold lettering. No other text.',
    light: 'Evening: warm hallway lamp light.',
  });
  shot('REVEAL.K01.alicia', {
    av: true, who: [her],
    shot: `Full-body fashion reference of exactly one woman, Alicia, on a plain light-grey studio background, standing in a relaxed three-quarter pose, head to toe in frame, a small confident smile. She wears ${HER.kDate}.`,
    light: 'Soft even studio light.',
  });
  shot('K01.2.2', {
    loc: 'VELLISTRA_ROOFTOP', who: [{ id: 'kai', face: true }],
    shot: `Medium shot looking up a glass staircase in the rooftop ballroom: Kai, in ${KAI_TUX}, stands at the top beside an older donor; he has stopped mid-sentence and stares down toward the camera, quietly undone.`,
    light: 'Night: golden ballroom light.',
  });
  shot('K01.3.1', {
    loc: 'VELLISTRA_ROOFTOP', who: [{ id: 'kai', face: true }],
    shot: `Wide shot of the grand rooftop gala above New York: Kai, in ${KAI_TUX}, stands by the bar on the right, glass in hand. Round candlelit tables with white cloths, a string quartet and elegant donors in black tie, a huge screen on one wall showing slow footage of the sun's surface.`,
    light: 'Night: golden candlelight, the Manhattan skyline through the glass walls.',
  });
  shot('K01.3.2', {
    loc: 'VELLISTRA_ROOFTOP', who: [dan],
    shot: `A glitch frame in the glass rooftop ballroom: among elegant donors in black tie, Daniel stands holding an open ring box, searching the crowd; he wears ${DAN.main}. Green digital distortion crackles around him.`,
    light: 'Night: golden ballroom light, green glitch light.',
  });
  shot('K01.4.1', {
    loc: 'VELLISTRA_BALCONY', who: [{ id: 'kai', face: true }],
    shot: `Medium shot of Kai on the quiet glass balcony, in ${KAI_TUX} with the bow tie loosened, leaning on the railing and staring at the camera, searching. The city lights far below.`,
    light: 'Night: cool city light and warm party light from the glass doors.',
  });
  shot('K01.4.2', {
    loc: 'VELLISTRA_BALCONY', who: [{ id: 'kai', face: false }],
    shot: `Medium wide shot of Kai, in ${KAI_TUX}, walking away from the camera through the glass doors into the golden ballroom without looking back, seen from behind.`,
    light: 'Night: golden light through the doors.',
  });

  // ---- PLATES: the post-date shots with her date outfit in clay, for the live swaps of the player's look
  set('PLATES');
  const CLAY = 'sculpted from smooth matte light-grey clay: one flat uniform grey, no fabric texture, no pattern, no colour, no shine, exactly like an unpainted plaster statue of the clothes';
  const KEEP = 'Keep everything else in image 1 exactly the same: the camera, the pose, every other person and what they wear, the place and the light.';
  for (const c of ['T01.3.1', 'T01.4.1', 'T01.4.3']) for (const av of ['alicia', 'nia', 'rose']) {
    shot(`PLATE.${c}.${av}`, {
      dep: `${c}.${av}`, edit: { refs: [`art/cgi/v4/${c}.${av}.1.jpg`], notes: 'Image 1 is the finished shot.' },
      shot: `Edit image 1: replace the young woman's clothes, bag and shoes with a plain sleeveless fitted midi dress and simple heels ${CLAY}. Only the clothes are clay: her face, skin, hair and hands stay fully real and in natural colour. ${KEEP}`,
    });
  }
  // D01: the player styles Daniel, so his clothes are the clay ones (hers stay real)
  const DAN_CLAY = `replace Daniel's clothes and shoes (the young man's) with a plain long-sleeved crewneck top, plain straight trousers and simple shoes ${CLAY}. Only his clothes are clay: his face, skin and hands stay fully real and in natural colour, and his short hair stays exactly as in image 1, jet black and glossy, never grey or white`;
  for (const c of ['D01.2.5', 'D01.2.6', 'D01.4.3']) {
    shot(`PLATE.${c}`, { dep: c, edit: { refs: [`art/cgi/v4/${c}.1.jpg`], notes: 'Image 1 is the finished shot.' }, shot: `Edit image 1: ${DAN_CLAY}. ${KEEP}` });
  }
  for (const c of ['D01.3.2', 'D01.4.1']) for (const av of ['alicia', 'nia', 'rose']) {
    shot(`PLATE.${c}.${av}`, { dep: `${c}.${av}`, edit: { refs: [`art/cgi/v4/${c}.${av}.1.jpg`], notes: 'Image 1 is the finished shot.' }, shot: `Edit image 1: ${DAN_CLAY}. The young woman's clothes stay exactly as they are, fully real. ${KEEP}` });
  }

  // ---- EXTRA: establishing shots, portraits, the split, the title, the tutorial model
  set('EXTRA');
  const ESTAB = {
    ALICIA_APT_BEDROOM: ['Exterior at dawn: a row of red-brick Brooklyn brownstones with stoops and leafy trees, one top-floor window lit warm.', 'Dawn, soft pink morning light.'],
    ASTRA_HALLWAY: ['A long narrow hallway in the old Brooklyn industrial building, doors along one side, the door at the far end.', 'Night, flickering ceiling lights.', true],
    ASTRA_STUDIO: ['Exterior of an old red-brick industrial building in Brooklyn converted into design studios: tall factory windows, ivy, a wide steel door.', 'Late morning sun.'],
    BLOOM_TERRACE: ['Wide shot of the Brooklyn rooftop garden under an enormous rippling green and violet aurora, strings of fairy lights, the Manhattan skyline glowing beyond.', 'Night, lit by the aurora.', true],
    BUSHWICK_BAR: ['Exterior of a tiny bar on a Bushwick corner: a small glowing window, a plain round hanging sign with only a painted record on it and no lettering, brick walls with colourful abstract graffiti shapes.', 'Night, warm window light.'],
    BUSHWICK_STREET: ['An empty Bushwick street at 1 a.m.: wet asphalt, brick warehouses covered in graffiti, steam rising from a grate.', 'Night: orange sodium street lamps reflected in the wet road.', true],
    CAMPUS_QUAD: ['A college quad: a wide lawn, paved paths, iron lamp posts, old brick buildings with a few lit windows, a clear sky.', 'Night: warm lamp light.', true],
    DORM_HALL: ['A college campus on move-in day: old brick dorm buildings, cars with open trunks, cardboard boxes on the lawn.', 'Warm late-summer afternoon light.'],
    DORM_ROOM: ['An old brick college dorm building at evening, rows of warm lit windows, string lights in some of them.', 'Evening, blue dusk.'],
    DOYLE_KITCHEN: ['Exterior of a modest two-storey family house in Queens: siding, a small porch, a car in the driveway, a warm kitchen window.', 'Morning light.'],
    LITTLE_BEAN: ['Exterior of a small corner cafe in Brooklyn: a dark green awning, a bay window glowing warm, a bench and bikes outside.', 'Morning light.'],
    MAYA_HOUSE: ['A brownstone on a quiet residential street at evening, warm candlelit windows on the parlour floor, a stoop with potted plants; across the street, a huge dark modern mansion.', 'Evening, blue dusk and warm windows.'],
    UNION_HALL: ['Exterior of a stone student union building, its tall windows glowing with string lights and coloured party light.', 'Night.'],
    VELLISTRA_BALCONY: ['The glass balcony at the top of a Manhattan skyscraper, golden party light spilling from the doors, the city lights far below.', 'Night.', true],
    VELLISTRA_ROOFTOP: ['A sleek glass skyscraper in Manhattan, its glass-walled top floor glowing gold with a party, the city skyline all around.', 'Night.'],
  };
  for (const [loc, [text, light, same]] of Object.entries(ESTAB)) shot(`ESTAB.${loc}`, { loc: same ? loc : undefined, shot: `${text} No people.`, light });
  shot('PORTRAIT.DANIEL', { loc: 'CAMPUS_QUAD', who: [dan], shot: 'Intimate chest-up portrait of Daniel in a camel cashmere sweater on the college quad, looking into the camera with a soft, knowing smile. Romantic.', light: 'Warm golden-hour light.' });
  shot('PORTRAIT.THEO', { loc: 'BUSHWICK_STREET', who: [{ id: 'theo', face: true }], shot: 'Intimate chest-up portrait of Theo in a salmon linen shirt with rolled sleeves, paint on his fingers, looking into the camera with a soft, knowing smile. Romantic.', light: 'Night, city lights blurred behind him.' });
  shot('PORTRAIT.KAI', { loc: 'VELLISTRA_BALCONY', who: [{ id: 'kai', face: true }], shot: 'Intimate chest-up portrait of Kai in a midnight-blue suit, the Manhattan skyline at night behind him, looking into the camera with a soft, knowing smile. Romantic.', light: 'Night, city lights.' });
  shot('SPLIT.DANIEL', { who: [{ id: 'daniel', face: true, note: 'match his face, hair and build, a few years younger. The clothes are as described above, not as in this image' }], shot: 'Close-up of Daniel, a few years younger, laughing freely, his face close to the camera, in a navy hoodie. Nostalgic and golden.', light: 'Warm golden college light.' });
  shot('SPLIT.THEO', { who: [{ id: 'theo', face: true }], shot: "Close-up of Theo's face close to the camera, his dark hoodie hood half up, a smear of green paint on his cheek, a half grin, a glowing aurora mural blurred behind him.", light: 'Night, green mural glow.' });
  shot('SPLIT.KAI', { who: [{ id: 'kai', face: true }], shot: "Close-up of Kai's face close to the camera, serious and unreadable, in a midnight-blue suit, city lights blurred behind him.", light: 'Night, cool city light.' });
  shot('TITLE', {
    loc: 'BLOOM_TERRACE', who: [herBack],
    shot: `Wide shot of Alicia standing alone on the rooftop garden, seen from behind in three-quarter view, her face tilted up to an enormous green and violet aurora filling the sky, hair lifting in the wind, the Brooklyn skyline glittering below. She wears ${HER.evening}. Epic, romantic, luminous. Leave the top third of the picture as open sky.`,
    light: 'Night, lit by the aurora.',
  });
  shot('MODEL.TUT01', {
    shot: 'Full-body fashion reference of exactly one tall fashion model on a plain light-grey studio background, standing in a relaxed three-quarter pose, head to toe in frame, her dark hair in a sleek low bun, her face turned slightly away and partly in shadow, wearing only a plain nude-beige slip, barefoot.',
    light: 'Soft even studio light.',
  });

  // ---- AVATAR: each avatar in her own everyday clothes in the studio (also the styling screen's base picture)
  set('AVATAR');
  for (const av of ['alicia', 'nia', 'rose']) {
    shot(`AVATAR.${av}`, {
      loc: 'ASTRA_STUDIO', who: [{ id: av, face: true }],
      shot: `Full-length shot of ${av === 'alicia' ? 'Alicia' : av === 'nia' ? 'Nia' : 'Rose'}, head to toe in frame, standing in her fashion studio in a relaxed three-quarter pose, smiling warmly at the camera. She wears ${EVERYDAY[av]}. Clothing racks and dress forms behind her.`,
      light: 'Soft daylight from the skylight.',
    });
  }

  // ---- MEM: the memory scenes, seen through her eyes (only the guy's face, unless the beat shows her)
  set('MEM');
  const memories = JSON.parse(readFileSync('content/memories.json', 'utf8'));
  const STYLE_OF = {
    DANIEL: 'his own warm classic style (knit sweaters, camel coats, oxford shirts)',
    THEO: 'his own artsy style (loose linen shirts, paint-flecked hoodies, vintage jackets)',
    KAI: 'his own sleek dark style (midnight-blue suits, black turtlenecks, silk shirts)',
  };
  const HER_IN = new Set(['MEM.L01.4', 'MEM.L01.5', 'MEM.L02.4', 'MEM.L03.4', 'MEM.L03.5']);
  const PAINTED = new Set(['MEM.R03.3', 'MEM.L02.1']); // she appears only as a painting or mural
  const NO_FACE = new Set(['MEM.R02.4', 'MEM.R04.2', 'MEM.R04.4', 'MEM.R08.4', 'MEM.R01.3', 'MEM.R09.3', 'MEM.L03.5', 'MEM.L01.5']);
  const NOBODY = new Set(['MEM.R07.1', 'MEM.R09.2']);
  for (const [id, m] of Object.entries(memories)) {
    const g = m.guy.toLowerCase();
    const name = m.guy[0] + m.guy.slice(1).toLowerCase();
    m.beats.forEach((b, i) => {
      const code = `MEM.${id}.${i + 1}`;
      let text = b.img.replace(/\bthe man's\b/g, `${name}'s`).replace(/\bthe man\b/g, name).replace(/^The man\b/, name);
      const who = [];
      if (!NOBODY.has(code)) who.push({ id: g, face: !NO_FACE.has(code), note: NO_FACE.has(code) ? `match ${name === 'Kai' ? 'his dark purple curls' : 'his hair'}, build and skin tone only; his face is not visible or only partly visible in this shot. The clothes are as described above, not as in this image` : undefined });
      if (HER_IN.has(code)) { text = text.replace(/\bthe woman\b/, 'Alicia'); who.push({ id: 'alicia', face: code !== 'MEM.L03.5' && code !== 'MEM.L01.5' }); }
      if (PAINTED.has(code)) { text = text.replace(/,? the woman is the reference woman\.?/, '.').replace(/two lovers painted/, `two lovers painted (Alicia and ${name})`); who.push({ id: 'alicia', face: true, note: `the woman in the painting is her: match her face, skin tone and hair, painted` }); }
      const pov = /point of view/i.test(text) ? ' The woman whose eyes we see through is never shown, except at most her hands.' : '';
      const wear = NOBODY.has(code) ? '' : ` ${name} is dressed for the moment in ${STYLE_OF[m.guy]}, or as described.`;
      const av = HER_IN.has(code) || PAINTED.has(code);
      shot(av ? `${code}.alicia` : code, { av, painted: PAINTED.has(code), who, shot: `${text}${pov}${wear} A memory: candid, intimate, a little nostalgic.`, light: 'Soft romantic light as described, gentle bloom.' });
    });
  }
  // the memories on common items: one square picture each, through her eyes
  set('ITEMMEM');
  const items = JSON.parse(readFileSync('content/cgi/items.json', 'utf8'));
  for (const it of items.filter((i) => /^[HM]C\d+$/.test(i.id) && i.memory)) {
    const g = it.guy.toLowerCase();
    const name = it.guy[0] + it.guy.slice(1).toLowerCase();
    const text = it.memory.replace(/\byour\b/g, 'her').replace(/\byou\b/g, 'her');
    shot(`MEM.${it.id}`, {
      square: true, who: [{ id: g, face: true }],
      shot: `A first-person point-of-view moment, as if seen through his girlfriend's eyes (she is never shown, except at most her hands): ${text}. ${name} is dressed for the moment in ${STYLE_OF[it.guy]}. Candid, intimate, nostalgic.`,
      light: 'Soft natural light for the moment, gentle bloom.',
    });
  }

  // ---- STUDIO: the hub, three slots of decor, each picture an edit of the one before
  set('STUDIO');
  const studio = JSON.parse(readFileSync('content/studio.json', 'utf8'));
  shot('STUDIO.000', { loc: 'ASTRA_STUDIO', shot: `${studio.basePrompt.replace(' No people.', '')} No people.`, light: 'Night: warm lamps, aurora through the skylight.' });
  const parentOf = (d) => (d[2] !== '0' ? `${d[0]}${d[1]}0` : d[1] !== '0' ? `${d[0]}00` : '000');
  for (const a of ['1', '2', '3']) for (const b of ['0', '1', '2', '3']) for (const c of ['0', '1', '2', '3']) {
    const d = `${a}${b}${c}`;
    if (b === '0' && c !== '0') continue;
    const k = d[2] !== '0' ? 2 : d[1] !== '0' ? 1 : 0;
    const slot = studio.slots[k]; const opt = slot.options.find((o) => o.id === d[k]);
    const p = parentOf(d);
    shot(`STUDIO.${d}`, {
      dep: `STUDIO.${p}`, edit: { refs: [`art/cgi/v4/STUDIO.${p}.1.jpg`], notes: 'Image 1 is the studio as it is now.' },
      shot: `Edit image 1: change only the ${slot.edit}: ${opt.desc}. Keep everything else exactly the same: the camera, the layout, the skylight with the aurora, the racks, the corkboard, the three portrait frames, the cracked glass panel and the light. No people.`,
    });
  }
}
export { REF };
