// The script page's Deploy button (pinned bottom right). Edits autosave as a draft; Deploy puts the draft
// live in the game, after two checks run on it:
//   1. spelling, grammar and tense (narration in the present tense): fixed straight away, each can be undone;
//   2. plot holes and continuity errors: each one is re-checked by a second, sceptical read, and only the ones
//      that hold up are shown, to edit or to approve as they are. Deploy waits until every one is handled.
import { useState } from 'react';
import { collectLines, scriptOutline, type Line } from '../content/lines';
import { api, type ScriptDoc, type Variant } from './shared';

interface Fix { id: string; before: string; after: string; why: string; undone: boolean; line: Line }
interface Issue { key: string; ids: string[]; problem: string; suggestion: string; why: string; lines: { id: string; text: string }[]; ok: boolean }
type Phase = 'idle' | 'checking' | 'review' | 'deploying' | 'done' | 'error';

const APPROVED = 'flare.studio.approved';
const approvedSet = () => new Set<string>(JSON.parse(localStorage.getItem(APPROVED) ?? '[]'));
const CHECKED = new Set(['say', 'nar', 'opt', 'place', 'brief', 'tip', 'mem']);

export function Deploy({ variant, doc, pending, flush, rev, onFixed, onLive, goTo }: {
  variant: Variant; doc: ScriptDoc; pending: boolean; flush: () => Promise<void>; rev: () => number;
  onFixed: () => void; onLive: (rev: number) => void; goTo: (id: string, text: string) => void;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState('');
  const [fixes, setFixes] = useState<Fix[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [err, setErr] = useState('');
  const [cost, setCost] = useState(0);

  const run = async () => {
    setOpen(true); setPhase('checking'); setErr(''); setFixes([]); setIssues([]); setCost(0);
    try {
      setStep('Saving the draft…');
      await flush();
      const lines = collectLines(doc.story as never, doc.memories as never).filter((l) => CHECKED.has(l.kind) && l.text?.trim());
      const byId = new Map(lines.map((l) => [l.id, l]));
      const outline = scriptOutline(doc.story as never, doc.memories as never);
      const parts = outline.split('\n=== ');
      const contextFor = (id: string) => (id.startsWith('mem:') ? outline.slice(outline.indexOf('=== MEMORY CARD'))
        : id.startsWith('date:') ? parts.filter((p) => p.startsWith('DATE ')).join('\n') : parts.find((p) => p.startsWith(`EPISODE ${id.split('/')[0]}:`)) ?? '');
      // one copy-edit request per episode (and one for the memories, one for the dates), in parallel
      const groups = new Map<string, Line[]>();
      for (const l of lines) { const g = l.id.startsWith('mem:') ? 'mem' : l.id.startsWith('date:') ? 'date' : l.id.split('/')[0]; groups.set(g, [...(groups.get(g) ?? []), l]); }
      const chunks: Line[][] = [];
      for (const g of groups.values()) for (let i = 0; i < g.length; i += 120) chunks.push(g.slice(i, i + 120));
      setStep(`Checking spelling, grammar and tense (${lines.length} lines) and reading the story for plot holes…`);
      let spent = 0;
      const copyJobs = chunks.map((c) => api<{ fixes: { id: string; text: string; why: string }[]; cost?: number }>('/studio/ai', {
        variant, task: 'copy', context: contextFor(c[0].id), lines: c.map((l) => ({ id: l.id, kind: l.kind, who: l.who, text: l.text })),
      }).then((r) => { spent += r.cost ?? 0; return r.fixes; }));
      const plotJob = api<{ issues: { ids: string[]; problem: string; suggestion: string }[]; cost?: number }>('/studio/ai', { variant, task: 'plot', outline })
        .then(async (r) => {
          spent += r.cost ?? 0;
          setStep('Double-checking each possible plot hole…');
          const seen = approvedSet();
          const checked = await Promise.all(r.issues.map((i) => api<{ real: boolean; why: string; cost?: number }>('/studio/ai', { variant, task: 'verify', outline, issue: i })
            .then((v) => { spent += v.cost ?? 0; return { ...i, ...v }; })));
          return checked.filter((i) => i.real).map((i) => {
            const key = [...i.ids].sort().join(',');
            return { key, ids: i.ids, problem: i.problem, suggestion: i.suggestion, why: i.why, ok: seen.has(key), lines: i.ids.map((id) => ({ id, text: byId.get(id)?.text ?? '' })).filter((x) => x.text) };
          }).filter((i) => i.lines.length);
        });
      const [copy, found] = await Promise.all([Promise.all(copyJobs), plotJob]);
      // the copy fixes go in at once
      const fx: Fix[] = [];
      for (const f of copy.flat()) {
        const line = byId.get(f.id);
        if (!line || line.text === f.text) continue;
        fx.push({ id: f.id, before: line.text, after: f.text, why: f.why, undone: false, line });
        line.set(f.text);
      }
      if (fx.length) onFixed();
      setFixes(fx); setIssues(found); setCost(spent);
      if (found.every((i) => i.ok)) await deploy(fx.length > 0);
      else setPhase('review');
    } catch (e) { setErr(String((e as Error).message)); setPhase('error'); }
  };

  const deploy = async (waitSave = true) => {
    setPhase('deploying'); setStep('Putting the script live…');
    try {
      if (waitSave) await new Promise((r) => setTimeout(r, 400));
      await flush();
      const r = await api<{ rev: number }>('/studio/deploy', { variant, rev: rev() });
      onLive(r.rev); setPhase('done');
    } catch (e) { setErr(String((e as Error).message)); setPhase('error'); }
  };

  const undo = (f: Fix) => { f.line.set(f.undone ? f.after : f.before); f.undone = !f.undone; setFixes([...fixes]); onFixed(); };
  const approve = (i: Issue) => {
    i.ok = true; setIssues([...issues]);
    localStorage.setItem(APPROVED, JSON.stringify([...approvedSet(), i.key]));
  };
  const left = issues.filter((i) => !i.ok).length;

  return (
    <>
      <button className={`sf-deploy ${pending ? 'pending' : ''}`} onClick={() => (phase === 'idle' || phase === 'done' || phase === 'error' ? run() : setOpen(true))}
        disabled={phase === 'checking' || phase === 'deploying'} title={pending ? 'Check the draft and put it live in the game' : 'The game already plays this script'}>
        {phase === 'checking' ? 'Checking…' : phase === 'deploying' ? 'Deploying…' : phase === 'review' ? `Review (${left})` : 'Deploy'}
        {pending && phase === 'idle' && <i className="dot" />}
      </button>
      {open && (
        <div className="sf-dpanel">
          <div className="sf-dhead">
            <b>{phase === 'done' ? 'Live in the game' : phase === 'review' ? 'Before it goes live' : phase === 'error' ? 'Not deployed' : 'Deploying the script'}</b>
            <span className="st-spacer" />
            <button className="sf-close" onClick={() => setOpen(false)}>✕</button>
          </div>
          {(phase === 'checking' || phase === 'deploying') && <p className="st-fine sf-dstep"><span className="spin" /> {step}</p>}
          {phase === 'error' && (
            <div><p className="st-err">{err}</p>
              <div className="st-row"><button className="st-btn small" onClick={run}>Try again</button><button className="st-btn ghost small" onClick={() => deploy(false)}>Deploy without the checks</button></div></div>
          )}
          {phase === 'done' && <p className="st-fine">The game plays this script now (rev {rev()}).{cost ? ` Checks cost $${cost.toFixed(3)}.` : ''}</p>}
          {(phase === 'review' || phase === 'done' || phase === 'deploying') && (
            <>
              <h4>Spelling, grammar and tense {fixes.length ? `· ${fixes.filter((f) => !f.undone).length} fixed` : '· nothing to fix'}</h4>
              {fixes.map((f) => (
                <div key={f.id} className={`sf-fix ${f.undone ? 'undone' : ''}`}>
                  <code>{f.id}</code> <span className="st-fine">{f.why}</span>
                  <p><del>{f.before}</del></p><p><ins>{f.after}</ins></p>
                  <button className="st-btn ghost small" onClick={() => undo(f)}>{f.undone ? 'Redo' : 'Undo'}</button>
                </div>
              ))}
              <h4>Story check {issues.length ? `· ${issues.length} possible problem${issues.length > 1 ? 's' : ''}, each confirmed by a second read` : '· no plot holes found'}</h4>
              {issues.map((i) => (
                <div key={i.key} className={`sf-issue ${i.ok ? 'ok' : ''}`}>
                  <p><b>{i.problem}</b></p>
                  {i.lines.map((l) => <p key={l.id} className="sf-quote"><code>{l.id}</code> “{l.text}”</p>)}
                  {i.suggestion && <p className="st-fine">Suggested fix: {i.suggestion}</p>}
                  {i.why && <p className="st-fine">Why it holds up: {i.why}</p>}
                  <div className="st-row">
                    {i.ok ? <span className="st-fine">Approved as it is</span> : <>
                      <button className="st-btn small" onClick={() => { goTo(i.lines[0].id, i.lines[0].text); setOpen(false); }}>Edit</button>
                      <button className="st-btn ghost small" onClick={() => approve(i)}>Approve as is</button>
                    </>}
                  </div>
                </div>
              ))}
              {phase === 'review' && (
                <div className="st-row sf-dfoot">
                  <button className="st-btn primary" disabled={left > 0} onClick={() => deploy()}>{left ? `${left} to handle before deploying` : 'Deploy now'}</button>
                  <button className="st-btn ghost small" onClick={run}>Check again</button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
