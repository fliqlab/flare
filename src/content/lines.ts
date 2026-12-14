// Every editable line of the script, with a stable id, for the studio's script editor and for applying
// its edits. Pure (no imports), so scripts/bake-studio.mjs can load it with node --experimental-strip-types.
// Ids are paths: "<episode>/<node index>[/opt/<id> | /r/<option>/<index> | /b/<result>/<index> | /m/<index>]",
// "date:<id>/brief", "date:<id>/tip/<n>", "mem:<item>/<beat>/<line>".

export type LineKind = 'say' | 'nar' | 'opt' | 'place' | 'img' | 'brief' | 'tip' | 'mem' | 'memimg';
export interface Line { id: string; group: string; scene: string; kind: LineKind; who?: string; text: string; set: (t: string) => void }

type AnyNode = Record<string, any>;
interface StoryLike { episodes: Record<string, { id: string; title: string; nodes: AnyNode[] }>; dates: Record<string, AnyNode> }

export function collectLines(story: StoryLike, memories?: Record<string, AnyNode>): Line[] {
  const out: Line[] = [];
  for (const [ep, e] of Object.entries(story.episodes)) {
    let scene = '';
    const walk = (nodes: AnyNode[], base: string) => nodes.forEach((n, i) => {
      const id = `${base}/${i}`;
      if (n.t === 'scene') scene = `${n.id} · ${n.loc}${n.time ? ` · ${n.time}` : ''}`;
      if (n.t === 'say' || n.t === 'nar') out.push({ id, group: ep, scene, kind: n.t, who: n.t === 'say' ? n.who : undefined, text: n.text, set: (t) => { n.text = t; } });
      if (n.t === 'place') out.push({ id, group: ep, scene, kind: 'place', text: n.name, set: (t) => { n.name = t; } });
      if (n.t === 'img' || n.t === 'placeholder') out.push({ id, group: ep, scene, kind: 'img', who: n.code, text: n.text, set: (t) => { n.text = t; } });
      if (n.t === 'choice') {
        for (const o of n.options) out.push({ id: `${id}/opt/${o.id}`, group: ep, scene, kind: 'opt', who: o.id, text: o.text, set: (t) => { o.text = t; } });
        if (n.replies) for (const [k, b] of Object.entries(n.replies)) walk(b as AnyNode[], `${id}/r/${k}`);
      }
      if (n.t === 'result') for (const [k, b] of Object.entries(n.branches)) walk(b as AnyNode[], `${id}/b/${k}`);
      if (n.t === 'memory') walk(n.nodes, `${id}/m`);
    });
    walk(e.nodes, ep);
  }
  for (const [id, d] of Object.entries(story.dates)) {
    out.push({ id: `date:${id}/brief`, group: `date:${id}`, scene: `Date ${id}`, kind: 'brief', text: d.brief, set: (t) => { d.brief = t; } });
    (d.tips ?? []).forEach((tip: string, k: number) => out.push({ id: `date:${id}/tip/${k}`, group: `date:${id}`, scene: `Date ${id}`, kind: 'tip', text: tip, set: (t) => { d.tips[k] = t; } }));
  }
  if (memories) for (const [id, m] of Object.entries(memories)) {
    m.beats.forEach((b: AnyNode, bi: number) => {
      out.push({ id: `mem:${id}/${bi}/img`, group: `mem:${id}`, scene: `${id} · ${m.title}`, kind: 'memimg', text: b.img, set: (t) => { b.img = t; } });
      b.lines.forEach((l: AnyNode, li: number) => out.push({ id: `mem:${id}/${bi}/${li}`, group: `mem:${id}`, scene: `${id} · ${m.title}`, kind: 'mem', who: l.who, text: l.text, set: (t) => { l.text = t; } }));
    });
  }
  return out;
}

export interface LineEdit { text: string; orig: string }
/** Apply studio edits in place. An edit only applies while the line still reads as it did when it was made
 *  (orig), so a re-parsed script never gets an edit meant for a different line. Returns how many applied. */
export function applyLines(lines: Line[], edits: Record<string, LineEdit>): number {
  let n = 0;
  for (const l of lines) {
    const e = edits[l.id];
    if (e && (e.orig === l.text || e.text === l.text)) { l.set(e.text); n++; }
  }
  return n;
}

/** The whole script as plain text for the plot check: one row per line as "[id] SPEAKER: text", with scene
 *  headings, choices, date results and memory scenes marked. Ids match collectLines. */
export function scriptOutline(story: StoryLike, memories?: Record<string, AnyNode>): string {
  const out: string[] = [];
  for (const [ep, e] of Object.entries(story.episodes)) {
    out.push(`\n=== EPISODE ${ep}: ${e.title}`);
    const walk = (nodes: AnyNode[], base: string, pad: string) => nodes.forEach((n, i) => {
      const id = `${base}/${i}`;
      if (n.t === 'scene') out.push(`${pad}--- scene ${n.id} · ${n.loc}${n.time ? ` · ${n.time}` : ''}`);
      else if (n.t === 'say') out.push(`${pad}[${id}] ${n.who}: ${n.text}`);
      else if (n.t === 'nar') out.push(`${pad}[${id}] NARRATION: ${n.text}`);
      else if (n.t === 'place') out.push(`${pad}[${id}] PLACE CARD: ${n.name}`);
      else if (n.t === 'timeline') out.push(`${pad}(the timeline switches to ${n.guy}'s)`);
      else if (n.t === 'date') out.push(`${pad}(the player styles the date ${n.id})`);
      else if (n.t === 'choice') {
        out.push(`${pad}CHOICE:`);
        for (const o of n.options) {
          out.push(`${pad}  [${id}/opt/${o.id}] option ${o.id}: ${o.text}`);
          const r = n.replies?.[o.id];
          if (r) walk(r, `${id}/r/${o.id}`, `${pad}    `);
        }
      } else if (n.t === 'result') {
        for (const [k, b] of Object.entries(n.branches)) { out.push(`${pad}IF THE DATE GOES ${k}:`); walk(b as AnyNode[], `${id}/b/${k}`, `${pad}  `); }
      } else if (n.t === 'memory') { out.push(`${pad}MEMORY FLASH:`); walk(n.nodes, `${id}/m`, `${pad}  `); }
    });
    walk(e.nodes, ep, '');
  }
  for (const [id, d] of Object.entries(story.dates)) out.push(`\n=== DATE ${id} (${d.guy ?? 'tutorial'}): brief: ${d.brief}`);
  if (memories) for (const [id, m] of Object.entries(memories)) {
    out.push(`\n=== MEMORY CARD ${id} (${m.guy}): ${m.title}`);
    m.beats.forEach((b: AnyNode, bi: number) => b.lines.forEach((l: AnyNode, li: number) => out.push(`[mem:${id}/${bi}/${li}] ${l.who === 'NAR' ? 'NARRATION' : l.who}: ${l.text}`)));
  }
  return out.join('\n');
}
