// Flare live-generation proxy (Cloudflare Worker).
// Holds the Runware key so the game page never sees it. Two endpoints:
//   POST /reveal  { dateId, setting, who, venue, face, items:[{name,slot,thumb}], mode?, base?, size? } -> { url, prompt }
//       Renders the player's styled look into the date venue (Flux Klein edit with references).
//       mode 'dress': venue is the character already standing there; only the clothes change (styling preview).
//   POST /look    { base, avatar, rest, items:[{name,slot,thumb}] } -> { url }   (CGI copy)
//       Her full-body look on a grey studio sweep, from her avatar sheet and the item cards she has on so far.
//   POST /swap    { base, code, avatar, look } -> { url }   (CGI copy)
//       A story shot after the date, with her in the look she chose: the shot's plate (or her pre-rendered
//       shot) plus the look render. The recipe for each shot is read from <base>swaps.json on Pages.
//   POST /dress   { from, base, slot, who, item:{name,slot,thumb}|null } -> { url }   (CGI design mode: one piece changed)
//   POST /scene   { base, code, avatar, look, items } -> { url }   (CGI: a date scene dressed in the player's look)
//   POST /line    { guy, cat, stars, scene, options:[a,b], examples } -> { choice, reply, thought }
//       Writes a power-up choice and his reaction in his voice.
//   GET  /health  -> { ok, image, text }
// Studio (the /flare/studio/ page; every POST needs { password } = the STUDIO_PASSWORD secret):
//   GET  /overrides?variant=cgi            -> { lines, media }   public: the game applies these at boot
//   GET  /media/<variant>/<name>           -> the studio's replacement image (JPG from KV)
//   POST /studio/check                     -> { ok }
//   POST /studio/render { prompt, refs, width, height, model?, fallback? } -> { url, cost, model, note? }
//        a re-roll, not saved yet; model 'flux' (default, falls back to Nano Banana 2 on failure) or 'nano'
//   POST /studio/save-image { variant, name, url, prompt }   keep a re-roll as <name>
//   POST /studio/revert-image { variant, name }               back to the built image
//   POST /studio/line { variant, id, text, orig }             edit a script line (text null = revert; legacy)
//   POST /studio/script { variant, story, memories, base, rev } save the whole edited script as the draft (story null = discard all)
//   POST /studio/draft { variant }                            -> { draft } the saved draft, if any
//   POST /studio/deploy { variant, rev }                      the draft goes live in the game
//   POST /studio/ai { task: copy|plot|verify, ... }           the checks Deploy runs (spelling/grammar/tense, plot holes)
// KV binding STUDIO holds ov:<variant> (the overrides JSON) and img:<variant>:<name> (image bytes).
// Secrets: RUNWARE_API_KEY (required), ANTHROPIC_API_KEY (optional, used for /line if set).
// Vars: ALLOWED_ORIGINS (comma list), ASSET_HOSTS (comma list of hosts allowed in image URLs),
//       IMAGE_MODEL, BACKUP_IMAGE_MODEL (default google:4@3, Nano Banana 2), TEXT_MODEL, ANTHROPIC_MODEL, DAILY_CAP.

const STYLE = 'Photoreal cinematic film still, warm glowing romantic colour grade, soft bloom, gentle aurora green and violet accents in the light, 35mm film grain, shallow depth of field. No text, no captions, no logos, no watermark.';
// The /flare/cgi/ copy: 3D game-CGI idol look (matches scripts/build-manifest.mjs STYLE_CGI).
const STYLE_CGI = 'Polished real-time 3D game CGI, Unreal Engine 5 style render from a premium otome romance game, not a photograph: handsome K-pop idol looks, smooth skin with soft subsurface scattering, silky strand-rendered hair, eyes of natural size and shape with realistic irises in deep natural colours (never glowing), soft relaxed eyelids and small gentle catchlights, soft cinematic lighting with a gentle rim light and light bloom, gentle aurora green and violet accents. Natural adult proportions; hands, when shown, have exactly five fingers in a relaxed pose. No text, no captions, no logos, no watermark.';

const VOICES = {
  DANIEL: 'Daniel Chen, 20, college sophomore in this timeline. Warm, careful, chooses words because he means them. Dry, almost accidental humour. Trails off mid-sentence when something hits him ("I. Um."). Secretly in love with Alicia since freshman year.',
  THEO: 'Theo, 24, the secret street artist LUMEN. Unhurried, imagistic, warm; reaches for sensory details and metaphors. Playful and daring at night. Every word lands. Her brother Connor, a cop, is hunting him.',
  KAI: 'Kai Vellistra, 22, a guarded young billionaire and her childhood friend. Restrained, precise, clipped at the edges; calm on the surface, clearly not calm underneath. Slight formal elegance. Starts sentences he does not finish. Says "Not yet."',
};
const CATS = {
  ALLURE: 'seductive, charged, a pull toward him',
  POISE: 'calm, luxurious confidence that builds trust; secrets shared',
  EASE: 'sporty, chill, playful, breaking tension with fun',
  CHAOS: 'loud, odd, outrageous, public and wild',
  TENDER: 'soft, vintage, vulnerable, sweet honesty',
  EDGE: 'dark, teasing, calling him out, making him chase',
};
const NANO_SIZES = [[1024, 1024], [848, 1264], [1264, 848], [896, 1200], [1200, 896], [928, 1152], [1152, 928], [768, 1376], [1376, 768], [512, 2048], [2048, 512]];
const STAR = { 1: 'small and light', 2: 'a real step forward', 3: 'huge, the boldest possible move' };

// soft abuse guard (per isolate)
const hits = new Map();
let day = '';
let dayCount = 0;

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || 'https://samfliqlab.github.io,http://localhost:5173,http://localhost:4173').split(',').map((s) => s.trim());
  const ok = allowed.includes(origin);
  return {
    ok,
    headers: {
      'Access-Control-Allow-Origin': ok ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  };
}
const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);

function assetOk(url, env) {
  try {
    const u = new URL(url);
    const hosts = (env.ASSET_HOSTS || 'samfliqlab.github.io,raw.githubusercontent.com').split(',').map((s) => s.trim());
    return u.protocol === 'https:' && hosts.includes(u.hostname);
  } catch { return false; }
}

async function runware(env, task) {
  const res = await fetch('https://api.runware.ai/v1', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RUNWARE_API_KEY}` },
    body: JSON.stringify([{ taskUUID: crypto.randomUUID(), ...task }]),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.errors?.length) throw new Error(`Runware ${res.status}: ${JSON.stringify(j.errors ?? j).slice(0, 300)}`);
  return j.data[0];
}

async function reveal(body, env) {
  const style = body.style === 'cgi' ? STYLE_CGI : STYLE;
  if (!assetOk(body.venue, env)) throw new Error('venue url not allowed');
  const dress = body.mode === 'dress';
  const refs = [body.venue];
  const notes = [dress
    ? 'Image 1 shows the person standing in the place. Keep the same person, face, hair, body, pose, camera, framing and place exactly the same; change only their clothes.'
    : 'Image 1 is the venue: keep its place, light and mood.'];
  if (body.face) {
    if (!assetOk(body.face, env)) throw new Error('face url not allowed');
    refs.push(body.face);
    notes.push(`Image ${refs.length} is ${body.who === 'her' ? 'the young woman' : 'the young man'}: keep the same face and hair exactly.`);
  }
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 6).map((i) => ({ name: clip(i.name, 60), slot: clip(i.slot, 12), thumb: i.thumb }));
  // the biggest pieces go in as pictures; the rest are described
  const pictured = items.filter((i) => ['dress', 'jacket', 'shirt', 'pants'].includes(i.slot) && assetOk(i.thumb, env)).slice(0, dress ? 3 : 2);
  for (const p of pictured) { refs.push(p.thumb); notes.push(`Image ${refs.length} is the ${p.name.toLowerCase()} they wear.`); }
  const outfit = items.map((i) => i.name.toLowerCase()).join(', ');
  const rest = clip(body.base, 120);
  let prompt;
  if (dress) {
    prompt = `${style}\nEdit image 1: dress the person in exactly this outfit: ${outfit || 'nothing new'}.${rest ? ` Anything not listed stays as ${rest}.` : ''} Full length, head to toe in frame, same pose and place.\n${notes.join(' ')}`;
  } else {
    const person = !body.face ? 'A tall fashion model, face partly in shadow,' : body.who === 'her' ? 'The young woman' : 'The young man';
    prompt = `${style}\nScene: ${clip(body.setting, 200)}. ${person} stands in the venue in a full-length shot, wearing exactly this outfit: ${outfit}. A confident, romantic moment, looking toward the camera like someone special just saw them.\n${notes.join(' ')}`;
  }
  const small = body.size === 'preview';
  const r = await runware(env, {
    taskType: 'imageInference', model: env.IMAGE_MODEL || 'bfl:flux@3-image-klein', width: small ? 576 : 768, height: small ? 1024 : 1376, numberResults: 1, outputFormat: 'JPG',
    positivePrompt: prompt, inputs: { referenceImages: refs },
  });
  return { url: r.imageURL, prompt };
}

const AVATARS = ['alicia', 'nia', 'rose', 'model'];
// the dates where the player styles him: his reference sheet stands in for her avatar
const GUYS = ['daniel', 'theo', 'kai'];
function liveBase(body, env) {
  const base = String(body.base || '');
  if (!base.endsWith('/') || !assetOk(base, env)) throw new Error('base url not allowed');
  return base;
}
// look renders come back from Runware; only those may be passed on as references
function lookOk(url, env) {
  try { const u = new URL(url); return u.protocol === 'https:' && (env.LOOK_HOSTS || 'im.runware.ai').split(',').map((x) => x.trim()).includes(u.hostname); } catch { return false; }
}

async function look(body, env) {
  const base = liveBase(body, env);
  const guy = GUYS.includes(body.avatar) ? body.avatar : null;
  const av = guy || (AVATARS.includes(body.avatar) ? body.avatar : 'alicia');
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 4).map((i) => ({ name: clip(i.name, 60), slot: clip(i.slot, 12), thumb: i.thumb })).filter((i) => assetOk(i.thumb, env));
  const refs = [guy ? `${base}sheet.${guy}.jpg` : `${base}avatar.${av}.jpg`, ...items.map((i) => i.thumb)];
  const who = guy ? `Image 1 is his character sheet: keep his face, skin tone, eyes, build and his exact hairstyle and hair colour${clip(body.age, 40) ? `, as he looks at ${clip(body.age, 40)}` : ''}`
    : av === 'model' ? 'Image 1 is the fashion model: keep her, her hair and her face turned partly away in shadow' : 'Image 1 is her character sheet: keep her face, skin tone, eyes and her exact hairstyle, length and colour (braids stay braids, curls stay curls)';
  const [one, she, her] = guy ? ['man', 'He', 'him'] : ['woman', 'She', 'her'];
  const worn = items.map((i, k) => `the ${i.name.toLowerCase()} (image ${k + 2})`).join(', ');
  const rest = clip(body.rest, 160);
  const prompt = `${STYLE_CGI}
Full-body fashion reference of exactly one ${one} (a single person, shown once) on a plain light-grey studio background, standing in a relaxed three-quarter pose, head to toe in frame.
${who}.
${items.length ? `${she} wears ${worn}, matching each piece's colour, material and shape exactly.${rest ? ` For anything not listed ${she.toLowerCase()} keeps ${rest}.` : ''}` : `${she} wears ${rest || `the clothes from image 1`}.`}
The picture shows only ${her}, once: no item cards, no product shots, no second figure.`;
  const r = await runware(env, { taskType: 'imageInference', model: env.IMAGE_MODEL || 'bfl:flux@3-image-klein', width: 576, height: 1024, numberResults: 1, outputFormat: 'JPG', positivePrompt: prompt, inputs: { referenceImages: refs } });
  return { url: r.imageURL };
}

// Design mode: one piece at a time. Edit the picture on screen (from) so that only one piece of the
// person's outfit changes; item null puts back the piece they wear in the base picture.
const SLOT_WORDS = {
  dress: ['outfit', 'the clothes on the body (top and bottom, everything except any jacket, bag and shoes)'],
  shirt: ['shirt', 'the shirt or top'], pants: ['trousers', 'the trousers'], shoes: ['shoes', 'the shoes'],
  jacket: ['jacket', 'the jacket or outer layer'], handbag: ['bag', 'the bag'],
};
async function dress(body, env, selfHost) {
  const okUrl = (u) => { try { return assetOk(u, env) || lookOk(u, env) || new URL(u).hostname === selfHost; } catch { return false; } };
  if (!okUrl(body.from) || !okUrl(body.base)) throw new Error('picture url not allowed');
  const words = SLOT_WORDS[body.slot];
  if (!words) throw new Error('bad slot');
  const him = body.who === 'him';
  const [pr, ps] = him ? ['he', 'his'] : ['she', 'her'];
  const keep = `Keep everything else in image 1 exactly the same, pixel for pixel where possible: the same person, ${ps} face, hair, skin, body, pose and expression, every other piece ${pr} wears, the background, the room and every object in it, the light, the camera, the framing and the crop. Do not remove, add or move anything else.`;
  let refs, prompt;
  const it = body.item;
  if (it) {
    if (!assetOk(it.thumb, env)) throw new Error('item url not allowed');
    refs = [body.from, it.thumb];
    prompt = `${STYLE_CGI}
Edit image 1, a full-length picture of one person. Change only ${ps} ${words[0]}: replace ${words[1]} with exactly the ${clip(it.name, 60).toLowerCase()} shown in image 2, matching its colour, material, pattern, cut and length exactly, worn naturally and fitted to ${ps} body and pose.
${keep}
Image 2 is only the piece of clothing, on its own: do not copy its background or show it a second time.`;
  } else {
    refs = [body.from, body.base];
    prompt = `${STYLE_CGI}
Edit image 1, a full-length picture of one person. Change only ${ps} ${words[0]}: put back ${words[1]} ${pr} wears in image 2, exactly as it looks there${body.slot === 'jacket' || body.slot === 'handbag' ? ` (if ${pr} has none in image 2, take it off)` : ''}.
${keep}
Image 2 is only a guide for that one piece: take nothing else from it.`;
  }
  const r = await runware(env, { taskType: 'imageInference', model: env.IMAGE_MODEL || 'bfl:flux@3-image-klein', width: 720, height: 1296, numberResults: 1, outputFormat: 'JPG', positivePrompt: prompt, inputs: { referenceImages: refs } });
  return { url: r.imageURL };
}

// ---- studio
const VARIANTS = ['cgi', 'photo'];
const fails = new Map();
function checkPassword(body, env, ip) {
  if (!env.STUDIO_PASSWORD) throw Object.assign(new Error('STUDIO_PASSWORD secret not set on the worker'), { status: 503 });
  const f = (fails.get(ip) || []).filter((t) => Date.now() - t < 600_000);
  if (f.length >= 10) throw Object.assign(new Error('too many wrong passwords, try again in 10 minutes'), { status: 429 });
  const a = String(body.password || ''); const b = String(env.STUDIO_PASSWORD);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  if (diff) { fails.set(ip, [...f, Date.now()]); throw Object.assign(new Error('wrong password'), { status: 401 }); }
}
const variantOf = (v) => (VARIANTS.includes(v) ? v : 'cgi');
const nameOk = (n) => /^[A-Za-z0-9_.-]{1,80}$/.test(String(n || ''));
async function readOv(env, variant) {
  const j = await env.STUDIO.get(`ov:${variant}`, 'json');
  return { lines: {}, media: {}, ...(j || {}) };
}
const writeOv = (env, variant, ov) => env.STUDIO.put(`ov:${variant}`, JSON.stringify(ov));

async function studio(path, body, env, selfHost) {
  if (path === '/studio/check') return { ok: true };
  const variant = variantOf(body.variant);
  if (path === '/studio/render') {
    const refs = (Array.isArray(body.refs) ? body.refs : []).slice(0, 6).map(String);
    for (const r of refs) {
      let ok = assetOk(r, env) || lookOk(r, env);
      try { ok = ok || new URL(r).hostname === selfHost; } catch { /* bad url */ }
      if (!ok) throw new Error(`ref not allowed: ${r.slice(0, 80)}`);
    }
    const w = Math.min(1536, Math.max(256, Number(body.width) || 768)); const h = Math.min(1536, Math.max(256, Number(body.height) || 1376));
    const prompt = clip(body.prompt, 2900);
    const flux = () => {
      const task = { taskType: 'imageInference', model: env.IMAGE_MODEL || 'bfl:flux@3-image-klein', width: Math.round(w / 16) * 16, height: Math.round(h / 16) * 16, numberResults: 1, outputFormat: 'JPG', includeCost: true, positivePrompt: prompt };
      if (refs.length) task.inputs = { referenceImages: refs };
      return runware(env, task);
    };
    const nano = () => {
      // Nano Banana 2 only takes fixed sizes: use the 1K one nearest in shape.
      const [nw, nh] = NANO_SIZES.reduce((a, b) => (Math.abs(Math.log((b[0] / b[1]) / (w / h))) < Math.abs(Math.log((a[0] / a[1]) / (w / h))) ? b : a));
      const task = { taskType: 'imageInference', model: env.BACKUP_IMAGE_MODEL || 'google:4@3', width: nw, height: nh, numberResults: 1, outputFormat: 'JPG', includeCost: true, positivePrompt: prompt };
      if (refs.length) task.inputs = { referenceImages: refs };
      return runware(env, task);
    };
    if (body.model === 'nano') { const r = await nano(); return { url: r.imageURL, cost: r.cost, model: 'nano' }; }
    let r;
    try { r = await flux(); } catch (e) {
      // Flux failed (down, refused, timed out): fall back to Nano Banana 2 unless asked not to.
      if (body.fallback === false) throw e;
      r = await nano();
      return { url: r.imageURL, cost: r.cost, model: 'nano', note: `Flux failed, used Nano Banana 2 (${String(e.message).slice(0, 120)})` };
    }
    return { url: r.imageURL, cost: r.cost, model: 'flux' };
  }
  if (path === '/studio/save-image') {
    if (!nameOk(body.name)) throw new Error('bad name');
    if (!lookOk(body.url, env)) throw new Error('url not allowed');
    const res = await fetch(body.url);
    if (!res.ok) throw new Error(`could not fetch the image (${res.status})`);
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 8e6) throw new Error('image too big');
    await env.STUDIO.put(`img:${variant}:${body.name}`, buf, { metadata: { type: res.headers.get('content-type') || 'image/jpeg' } });
    const ov = await readOv(env, variant);
    ov.media[body.name] = { v: Date.now(), prompt: clip(body.prompt, 2900) };
    await writeOv(env, variant, ov);
    return { ok: true, v: ov.media[body.name].v };
  }
  if (path === '/studio/revert-image') {
    if (!nameOk(body.name)) throw new Error('bad name');
    const ov = await readOv(env, variant);
    delete ov.media[body.name];
    await writeOv(env, variant, ov);
    await env.STUDIO.delete(`img:${variant}:${body.name}`);
    return { ok: true };
  }
  if (path === '/studio/line') {
    const id = clip(body.id, 120);
    if (!id) throw new Error('bad id');
    const ov = await readOv(env, variant);
    if (body.text == null) delete ov.lines[id];
    else ov.lines[id] = { text: clip(body.text, 600), orig: clip(body.orig, 600) };
    await writeOv(env, variant, ov);
    return { ok: true };
  }
  if (path === '/studio/script') {
    // Saves the whole edited script (story + memory scenes) as the DRAFT: it autosaves here and only goes
    // live in the game with /studio/deploy. rev guards against two tabs overwriting each other.
    // story null discards: the draft and the live script edits both go, back to the repo's script.
    const draft = await env.STUDIO.get(`draft:${variant}`, 'json');
    const ov = await readOv(env, variant);
    const rev = draft?.rev ?? ov.script?.rev ?? 0;
    if (Number(body.rev ?? 0) !== rev) throw Object.assign(new Error(`conflict: the script was saved elsewhere (now at rev ${rev}); reload to get it`), { status: 409 });
    if (body.story == null) { delete ov.script; await writeOv(env, variant, ov); await env.STUDIO.delete(`draft:${variant}`); return { ok: true, rev: 0 }; }
    const st = body.story; const mem = body.memories;
    if (typeof st !== 'object' || typeof st.episodes !== 'object' || typeof st.dates !== 'object' || typeof mem !== 'object' || mem === null) throw new Error('bad script');
    const size = JSON.stringify(st).length + JSON.stringify(mem).length;
    if (size > 2e6) throw new Error('script too big');
    const next = { story: st, memories: mem, base: clip(body.base, 40), rev: rev + 1, at: Date.now() };
    await env.STUDIO.put(`draft:${variant}`, JSON.stringify(next));
    return { ok: true, rev: rev + 1 };
  }
  if (path === '/studio/draft') {
    const draft = await env.STUDIO.get(`draft:${variant}`, 'json');
    return { draft: draft || null };
  }
  if (path === '/studio/deploy') {
    // the saved draft goes live in the game
    const draft = await env.STUDIO.get(`draft:${variant}`, 'json');
    if (!draft) throw new Error('nothing to deploy: no saved draft');
    if (Number(body.rev ?? 0) !== draft.rev) throw Object.assign(new Error(`conflict: the draft is at rev ${draft.rev}; reload`), { status: 409 });
    const ov = await readOv(env, variant);
    ov.script = { ...draft, deployed: Date.now() };
    ov.lines = {};
    await writeOv(env, variant, ov);
    return { ok: true, rev: draft.rev, at: ov.script.deployed };
  }
  if (path === '/studio/ai') return scriptCheck(body, env);
  throw new Error('not found');
}

// ---- the checks Deploy runs on the script (studio only)
const CHECK_MODEL = (env, task) => (task === 'copy' ? env.COPY_MODEL : env.CHECK_MODEL) || 'anthropic:claude@opus-4.8';
const PREMISE = 'Flare is a romance visual novel. Alicia (the player can rename her and pick her look), 23, a Latina fashion designer in Brooklyn, is pulled by "the Fragment" (a talking solar-flare orb) between timelines: in each one her life is built around a different man (Daniel, her college friend; Theo, a secret street artist; Kai, a guarded billionaire childhood friend). Time jumps, flashbacks, glitches, memory flashes and alternative timelines are part of the design: things that differ BETWEEN timelines are intended, not errors.';
async function ask(env, prompt, task) {
  const r = await runware(env, { taskType: 'textInference', model: CHECK_MODEL(env, task), includeCost: true, messages: [{ role: 'user', content: prompt }] });
  const text = r.text ?? r.content ?? r.choices?.[0]?.message?.content ?? '';
  return { json: jsonFrom(text), cost: r.cost };
}
/** The first complete JSON object in a reply (models sometimes wrap it in prose or code fences). */
function jsonFrom(text) {
  const t = String(text);
  for (let start = t.indexOf('{'); start >= 0; start = t.indexOf('{', start + 1)) {
    let depth = 0, str = false, esc = false;
    for (let i = start; i < t.length; i++) {
      const c = t[i];
      if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
      if (c === '"') str = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) {
        try { return JSON.parse(t.slice(start, i + 1)); } catch { break; }
      }
    }
  }
  throw new Error('the checker gave no JSON');
}
async function scriptCheck(body, env) {
  const task = body.task;
  if (task === 'copy') {
    // spelling, grammar and tense, fixed without asking; a second, sceptical pass keeps only real fixes
    const lines = (Array.isArray(body.lines) ? body.lines : []).slice(0, 220).map((l) => ({ id: clip(l.id, 80), kind: clip(l.kind, 8), who: clip(l.who, 20), text: clip(l.text, 700) }));
    const context = clip(body.context, 60000);
    const rules = `Tense: narration (NARRATION rows) tells the story in the present tense ("I walk in", "he smiles"). A sentence about something that happened BEFORE the moment being narrated stays in the past tense and is correct: backstory ("It took me years of saving to open my label", "Daniel lent me a pen in freshman year"), what happened earlier ("Which is why I didn't go last time"), a flashback's aftermath. Only a verb that narrates the current moment in the past tense is wrong.
Dialogue keeps each character's voice, slang, fragments and casual style: only clear typos and broken grammar are wrong, never style or word choice ("had a date", "I don't believe it" are fine).
Never rephrase, restyle, shorten or change meaning, names, punctuation style or line breaks.`;
    const prompt = `${PREMISE}
You copy-edit lines of its script: fix only spelling mistakes, grammar mistakes and wrong tense.
${rules}
The episode, for context (rows are [id] SPEAKER: text):
${context}
Lines to check (JSON): ${JSON.stringify(lines)}
Only list a line that has a real mistake. Most lines are fine; an empty list is a good answer.
Reply with JSON only: {"fixes":[{"id":"<id>","text":"<the whole corrected line>","why":"<a few words: spelling|grammar|tense and what>"}]}`;
    const first = await ask(env, prompt, 'copy');
    const orig = new Map(lines.map((l) => [l.id, l.text]));
    let fixes = (first.json.fixes || []).filter((f) => orig.has(f.id) && typeof f.text === 'string' && f.text.trim() && f.text !== orig.get(f.id));
    let cost = first.cost || 0;
    if (fixes.length) {
      const check = `${PREMISE}
An editor proposed these corrections to lines of the script. Check each one sceptically against the rules and the episode. Keep a correction only if the original line has a real spelling mistake, a real grammar mistake, or narration of the current moment in the past tense, and the correction fixes only that.
${rules}
The episode, for context:
${context}
Proposed (JSON): ${JSON.stringify(fixes.map((f) => ({ id: f.id, original: orig.get(f.id), corrected: f.text, why: f.why })))}
Reply with JSON only: {"verdicts":[{"id":"<id>","reasoning":"<short>","keep":true or false}]}`;
      const second = await ask(env, check, 'copy');
      cost += second.cost || 0;
      const keep = new Set((second.json.verdicts || []).filter((v) => v.keep === true).map((v) => v.id));
      fixes = fixes.filter((f) => keep.has(f.id));
    }
    return { fixes: fixes.map((f) => ({ id: f.id, text: clip(f.text, 700), why: clip(f.why, 120) })), cost };
  }
  if (task === 'plot') {
    const outline = clip(body.outline, 120000);
    const prompt = `${PREMISE}
Below is the whole script, one line per row as [id] SPEAKER: text, with scene headings, choices (options and what follows each), date results and memory scenes.
Find real plot holes and continuity errors only: a fact that contradicts an earlier fact in the SAME timeline (where someone lives, names, ages, relationships, what a character knows, objects, places, events), an event that refers to something that never happened, a character who is in two places at once, a choice or result branch that contradicts the lines after it. Do not report style, pacing, tone, taste or anything that the timeline premise, a flashback, a glitch, a dream, a memory flash or a deliberate mystery explains. Do not invent problems: if you are not sure, leave it out. An empty list is a good answer.
Work in two steps. First write down, per timeline (the main one, then each man's), the concrete facts the script states about each character: where they live, ages, family, jobs, how they met, what they know, with the ids. Then compare the facts within each timeline and report only true contradictions, each quoting the exact lines by id.
SCRIPT:
${outline}
Reply with JSON only: {"facts":["<timeline: fact [ids]>", "..."], "issues":[{"ids":["<id>","<id>"],"problem":"<one or two plain sentences>","suggestion":"<a concrete fix>"}]}`;
    const { json, cost } = await ask(env, prompt);
    return { issues: (json.issues || []).slice(0, 20).map((i) => ({ ids: (i.ids || []).slice(0, 6).map((x) => clip(x, 80)), problem: clip(i.problem, 400), suggestion: clip(i.suggestion, 400) })), cost };
  }
  if (task === 'verify') {
    // a second, sceptical read of one flagged issue against the script itself
    const outline = clip(body.outline, 120000);
    const issue = { ids: (body.issue?.ids || []).slice(0, 6), problem: clip(body.issue?.problem, 400) };
    const prompt = `${PREMISE}
Someone flagged a possible plot hole in the script below. Check it sceptically against the script itself. It is real only if the quoted lines truly contradict each other within the same timeline and nothing in the script (the timeline premise, a flashback, a glitch, a memory flash, a later explanation, a deliberate mystery) accounts for it. Misread lines, matters of taste and things that differ between timelines are not real.
FLAGGED: ${JSON.stringify(issue)}
SCRIPT:
${outline}
First quote the exact lines involved, then reason step by step about whether they truly conflict, then decide.
Reply with JSON only: {"quotes":["<line>", "<line>"], "reasoning":"<your reasoning>", "real": true or false, "why":"<one plain sentence for the writer>"}`;
    const { json, cost } = await ask(env, prompt);
    return { real: json.real === true, why: clip(json.why, 300), cost };
  }
  throw new Error('bad task');
}

const recipes = new Map();
async function swapRecipe(base, file = 'swaps.json') {
  const hit = recipes.get(base + file);
  if (hit && Date.now() - hit.at < 600_000) return hit.data;
  const res = await fetch(`${base}${file}`);
  if (!res.ok) throw new Error(`no ${file} (${res.status})`);
  const data = await res.json();
  recipes.set(base + file, { at: Date.now(), data });
  return data;
}
const NAMES = { daniel: 'Daniel', theo: 'Theo', kai: 'Kai', gwen: 'Gwen', connor: 'Connor', maya: 'Maya' };

async function swap(body, env) {
  const base = liveBase(body, env);
  const av = AVATARS.includes(body.avatar) && body.avatar !== 'model' ? body.avatar : 'alicia';
  if (!lookOk(body.look, env)) throw new Error('look url not allowed');
  const { style, swaps } = await swapRecipe(base);
  const sw = swaps?.[clip(body.code, 24)];
  if (!sw) throw new Error('no such shot');
  let refs, prompt;
  if (sw.kind === 'plate') {
    refs = [`${base}${sw.plate.replace(/^live\//, '')}`, `${base}avatar.${av}.jpg`, body.look];
    const guys = (sw.guys || []).filter((g) => NAMES[g]);
    for (const g of guys) refs.push(`${base}sheet.${g}.jpg`);
    prompt = `${style}
Image 1 is a finished scene in which a grey clay mannequin stands in for a woman. Replace the mannequin with the woman in image 2: the same face, skin tone, eyes and exact hairstyle, wearing exactly the outfit shown in image 3, not the clothes in image 2. Put her exactly where the mannequin is, with the same pose, gesture, scale and direction, lit by the scene's own light. Keep everything else in image 1 the same: the camera, the set, the light and every other person. No grey mannequin and no mannequin stand may remain.
Scene: ${sw.scene}
${guys.map((g, k) => `Image ${k + 4} is ${NAMES[g]}'s character sheet, only to keep ${g === 'gwen' || g === 'maya' ? 'her' : 'his'} face right; leave ${g === 'gwen' || g === 'maya' ? 'her' : 'him'} as in image 1.`).join(' ')}`;
  } else {
    refs = [`${base}${sw.base.replace(/^live\//, '').replace('{avatar}', av)}`, body.look];
    prompt = `${style}
Edit image 1: change only the clothes of the woman in it, to exactly the outfit shown in image 2 (every piece, matching colour, material and shape). Keep her face, hair, pose, size and place, and keep everything else in image 1 exactly the same: the camera, the set, the light, the mural and any other person.
Scene: ${sw.scene}`;
  }
  const r = await runware(env, { taskType: 'imageInference', model: env.IMAGE_MODEL || 'bfl:flux@3-image-klein', width: 768, height: 1376, numberResults: 1, outputFormat: 'JPG', positivePrompt: prompt.slice(0, 2900), inputs: { referenceImages: refs } });
  return { url: r.imageURL };
}

// The date scenes, live: each scene's Nano Banana base picture has the styled person's date clothes in plain
// grey clay; Flux dresses them in the look the player made (the final design-mode picture plus the item cards).
// Recipes come from <base>scenes.json: { style, scenes: { code: { plate, who: 'her'|'daniel'|..., scene } } }.
async function scene(body, env) {
  const base = liveBase(body, env);
  const av = AVATARS.includes(body.avatar) && body.avatar !== 'model' ? body.avatar : 'alicia';
  if (!lookOk(body.look, env)) throw new Error('look url not allowed');
  const recipe = await swapRecipe(base, 'scenes.json');
  const sc = recipe.scenes?.[clip(body.code, 24)];
  if (!sc) throw new Error('no such scene');
  const him = sc.who !== 'her';
  const name = him ? NAMES[sc.who] || 'the young man' : 'the young woman';
  const [ps, pr] = him ? ['his', 'he'] : ['her', 'she'];
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 4).map((i) => ({ name: clip(i.name, 60).toLowerCase(), slot: clip(i.slot, 12), thumb: i.thumb }));
  const pictured = items.filter((i) => ['dress', 'shirt', 'pants', 'jacket'].includes(i.slot) && assetOk(i.thumb, env)).slice(0, 2);
  const refs = [`${base}${sc.plate.replace('{avatar}', av)}`, body.look, ...pictured.map((i) => i.thumb)];
  const prompt = `${recipe.style}
Edit image 1, a finished scene: ${name}'s clothes in it are plain grey clay. Dress ${him ? 'him' : 'her'} in exactly the outfit ${pr} wears in image 2: ${items.map((i) => i.name).join(', ') || 'the outfit in image 2'}, matching every piece's colour, material, pattern and cut, fitted to ${ps} pose in image 1. No grey clay may remain.
Keep everything else in image 1 exactly the same: ${ps} face, hair, pose and expression, every other person and what they wear, the place, the light, the camera and the framing. Take only the clothes from image 2, not its background or pose.
Scene: ${clip(sc.scene, 400).replace(/\bAlicia\b/g, 'the young woman')}
${pictured.map((i, k) => `Image ${k + 3} is the ${i.name} on its own, for its detail.`).join(' ')}`;
  const r = await runware(env, { taskType: 'imageInference', model: env.IMAGE_MODEL || 'bfl:flux@3-image-klein', width: 768, height: 1376, numberResults: 1, outputFormat: 'JPG', positivePrompt: prompt.slice(0, 2900), inputs: { referenceImages: refs } });
  return { url: r.imageURL };
}

function linePrompt(b) {
  const g = VOICES[b.guy];
  const cat = CATS[b.cat];
  if (!g || !cat) throw new Error('bad guy or category');
  const stars = Math.max(1, Math.min(3, Number(b.stars) || 1));
  const system = 'You write choices for a romance visual novel (soft sci-fi, warm, light soap, softcore vibe but tasteful; never explicit, never cheating). Reply with JSON only.';
  const user = `Love interest: ${g}
Player: Alicia, 23, warm, wry, Gen Z, sometimes says "Dios mío".
Scene so far: ${clip(b.scene, 400)}
The two scripted options are: A) ${clip(b.options?.[0], 160)} B) ${clip(b.options?.[1], 160)}
Write a THIRD option, a power-up choice of type ${b.cat} (${cat}), strength ${stars} star (${STAR[stars]}). Example of this strength: ${clip(b.examples?.[0], 80)}.
Return JSON: {"choice": "what Alicia does or says, max 14 words", "reply": "his reaction line in his voice, max 26 words", "thought": "Alicia's inner voice after, max 18 words"}`;
  return { system, user };
}

function parseLine(text) {
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('no json in reply');
  const j = JSON.parse(m[0]);
  if (!j.choice || !j.reply) throw new Error('incomplete reply');
  return { choice: clip(j.choice, 140), reply: clip(j.reply, 220), thought: clip(j.thought, 160) };
}

async function line(body, env) {
  const { system, user } = linePrompt(body);
  if (env.ANTHROPIC_API_KEY) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 300, system, messages: [{ role: 'user', content: user }] }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${JSON.stringify(j).slice(0, 200)}`);
    return { ...parseLine(j.content?.[0]?.text ?? ''), prompt: user };
  }
  const r = await runware(env, {
    taskType: 'textInference', model: env.TEXT_MODEL || 'anthropic:claude@haiku-4.5',
    // Runware's text API takes no system role: the instructions lead the user message
    messages: [{ role: 'user', content: `${system}\n\n${user}` }],
  });
  const text = r.text ?? r.content ?? r.message?.content ?? r.choices?.[0]?.message?.content ?? JSON.stringify(r);
  return { ...parseLine(text), prompt: user };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const { ok, headers } = cors(req.headers.get('Origin') || '', env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (url.pathname === '/health') {
      return json({ ok: true, image: !!env.RUNWARE_API_KEY, text: env.ANTHROPIC_API_KEY ? `anthropic:${env.ANTHROPIC_MODEL || 'claude-haiku-5-5'}` : `runware:${env.TEXT_MODEL || 'anthropic:claude@haiku-4.5'}` }, 200, headers);
    }
    if (req.method === 'GET' && url.pathname === '/overrides') {
      if (!env.STUDIO) return json({ lines: {}, media: {} }, 200, headers);
      const ov = await readOv(env, variantOf(url.searchParams.get('variant')));
      return new Response(JSON.stringify(ov), { status: 200, headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=20' } });
    }
    if (req.method === 'GET' && url.pathname.startsWith('/media/') && env.STUDIO) {
      const [, , variant, name] = url.pathname.split('/');
      const key = `img:${variantOf(variant)}:${decodeURIComponent(name || '')}`;
      const { value, metadata } = await env.STUDIO.getWithMetadata(key, 'arrayBuffer');
      if (!value) return new Response('not found', { status: 404, headers });
      return new Response(value, { status: 200, headers: { ...headers, 'Access-Control-Allow-Origin': '*', 'Content-Type': metadata?.type || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }
    if (req.method !== 'POST') return json({ error: 'not found' }, 404, headers);
    if (!ok) return json({ error: 'origin not allowed' }, 403, headers);
    if (!env.RUNWARE_API_KEY) return json({ error: 'RUNWARE_API_KEY secret not set on the worker' }, 503, headers);

    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    const now = Date.now();
    const h = (hits.get(ip) || []).filter((t) => now - t < 60_000);
    if (h.length >= 20) return json({ error: 'slow down' }, 429, headers);
    hits.set(ip, [...h, now]);
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) { day = today; dayCount = 0; }
    if (++dayCount > Number(env.DAILY_CAP || 3000)) return json({ error: 'daily cap reached' }, 429, headers);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400, headers); }
    if (url.pathname.startsWith('/studio/')) {
      try {
        if (!env.STUDIO) throw new Error('STUDIO KV binding missing');
        checkPassword(body, env, ip);
        return json(await studio(url.pathname, body, env, url.hostname), 200, headers);
      } catch (e) {
        return json({ error: String(e.message || e).slice(0, 300) }, e.status || 502, headers);
      }
    }
    try {
      if (url.pathname === '/reveal') return json(await reveal(body, env), 200, headers);
      if (url.pathname === '/look') return json(await look(body, env), 200, headers);
      if (url.pathname === '/swap') return json(await swap(body, env), 200, headers);
      if (url.pathname === '/dress') return json(await dress(body, env, url.hostname), 200, headers);
      if (url.pathname === '/scene') return json(await scene(body, env), 200, headers);
      if (url.pathname === '/line') return json(await line(body, env), 200, headers);
      return json({ error: 'not found' }, 404, headers);
    } catch (e) {
      return json({ error: String(e.message || e).slice(0, 300) }, 502, headers);
    }
  },
};
