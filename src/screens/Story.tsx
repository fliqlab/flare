import { useEffect, useState } from 'react';
import { useGame } from '../state/store';
import { Backdrop, Img } from '../components/Media';
import { Logo, Orb, SoundButton } from '../components/Bits';
import { GUY_INFO, powerups, SPEAKER_COLOR, type Guy, type Timeline } from '../content';
import { Styling } from './Styling';
import { Reveal } from './Reveal';
import { audio } from '../audio/audio';
import { AvatarScreen } from './Avatar';
import { named, herName } from '../game/avatar';

const NAMES: Record<string, string> = { ALICIA: 'Alicia', DANIEL: 'Daniel', THEO: 'Theo', KAI: 'Kai', FRAGMENT: 'The Fragment', CONNOR: 'Connor', MAYA: 'Mamá', NEWS: 'News', GWEN: 'Gwen' };

export function StoryScreen() {
  const run = useGame((s) => s.save.run);
  const { next } = useGame.getState();
  const [fxOn, setFxOn] = useState<{ name: string; key: number } | null>(null);
  useEffect(() => {
    if (!run?.fx) return;
    setFxOn(run.fx);
    const t = setTimeout(() => setFxOn(null), run.fx.name === 'CRACK3' ? 1800 : 1000);
    return () => clearTimeout(t);
  }, [run?.fx?.key]);

  if (!run) return null;
  if (run.block === 'styling') return <Styling />;
  if (run.block === 'reveal') return <Reveal />;
  if (run.block === 'dateprep') return <DatePrep />;
  if (run.block === 'split') return <Split />;
  if (run.block === 'avatar') return <AvatarScreen />;

  const line = run.line;
  const fragmentOnScreen = run.ep === 'HUB00' && /^HUB00\.[3-6]/.test(run.img ?? '');
  const glitchy = fxOn && (fxOn.name === 'GLITCH' || fxOn.name === 'FLICKER');
  const card = run.block === 'place' || run.block === 'timeline';

  return (
    <div className={`screen ${glitchy ? 'glitching' : ''} ${fxOn?.name === 'SHAKE' ? 'shaking' : ''}`}>
      <Backdrop code={run.img} />
      <StoryBar canSkip={!run.choice && !run.block} />
      {fragmentOnScreen && !card && <Orb style={{ left: '50%', top: '34%', marginLeft: -32 }} talking={line?.t === 'say' && line.who === 'FRAGMENT'} />}
      {!run.choice && !run.block && <button className="vn-tap" onClick={next} aria-label="Continue" />}
      {line && line.t === 'placeholder' && (
        <div className="dialogue nar" onClick={next}><p>{named(line.text)}</p></div>
      )}
      {line && (line.t === 'say' || line.t === 'nar') && <Dialogue />}
      {run.choice && <Choices />}
      {run.block === 'place' && run.place && <PlaceCard name={named(run.place.name)} />}
      {run.block === 'timeline' && run.timelineCard && <TimelineCard t={run.timelineCard} />}
      {run.block === 'tutorial' && <HubTutorial />}
      {fxOn && <Fx name={fxOn.name} k={fxOn.key} />}
    </div>
  );
}

/** Story mode keeps the chrome light: logo (triple-tap for dev), skip to the next choice, sound. */
function StoryBar({ canSkip }: { canSkip: boolean }) {
  const hubOpen = useGame((s) => s.save.hubIntroDone);
  const { skip, go } = useGame.getState();
  return (
    <div className="topbar story-bar">
      {hubOpen && <button className="icon-btn" onClick={() => { audio.sfx('tap'); go('hub'); }} aria-label="Back to the studio">‹</button>}
      <Logo size={18} />
      <span className="spacer" />
      {canSkip && <button className="skip-btn" onClick={skip}>Skip ››</button>}
      <SoundButton />
    </div>
  );
}

function Dialogue() {
  const line = useGame((s) => s.save.run?.line);
  const next = useGame((s) => s.next);
  if (!line || (line.t !== 'say' && line.t !== 'nar')) return null;
  if (line.t === 'nar') return <div className="dialogue nar" onClick={next}><p>{named(line.text)}</p></div>;
  const color = SPEAKER_COLOR[line.who] ?? '#fff';
  return (
    <div className="dialogue" onClick={next} style={{ ['--who' as string]: color } as React.CSSProperties}>
      <span className="who" style={{ color }}>{line.who === 'ALICIA' ? herName() : NAMES[line.who] ?? line.who}</span>
      <p>{named(line.text)}</p>
    </div>
  );
}

function Choices() {
  const choice = useGame((s) => s.save.run?.choice);
  const { choose, choosePU, roll } = useGame.getState();
  if (!choice) return null;
  return (
    <div className="choices">
      {choice.node.options.map((o) => (
        <button key={o.id} className="choice" onClick={() => choose(o.id)}>{named(o.text)}</button>
      ))}
      {choice.pus.map((p) => {
        const c = powerups.categories[p.cat];
        return (
          <button key={p.key} className="choice pu" onClick={() => !p.loading && choosePU(p.key)} style={{ animationDelay: '.1s' }}>
            <span className="pu-icon" style={{ color: c.color }} title={`${c.label} ${'★'.repeat(p.stars)}`}>{c.icon}</span>
            <span style={{ flex: 1 }}>{p.loading ? <span className="shimmer" /> : named(p.text ?? '')}</span>
          </button>
        );
      })}
      {choice.canRoll && <button className="choice roll" onClick={roll}>🎲 Another choice · 💎 100</button>}
    </div>
  );
}

/** Establishing card: where we are now. Tap to go on. */
function PlaceCard({ name }: { name: string }) {
  const close = useGame((s) => s.closeCard);
  const [a, b] = name.split(' · ');
  return (
    <button className="place-card" onClick={close} aria-label="Continue">
      <div className="place-name"><span className="nm">{a}</span>{b && <span className="sub">{b}</span>}</div>
    </button>
  );
}

/** "Timeline switched": fades in, names whose life she is in now. */
function TimelineCard({ t }: { t: Timeline }) {
  const close = useGame((s) => s.closeCard);
  const name = t === 'MAIN' ? 'The main timeline' : `${GUY_INFO[t].short}'s timeline`;
  const color = t === 'MAIN' ? '#b6ffcf' : GUY_INFO[t].accent;
  return (
    <button className="timeline-card" onClick={close} aria-label="Continue">
      <span className="small">{t === 'MAIN' ? 'Timeline restored' : 'Timeline switched'}</span>
      <span className="big" style={{ color }}>{name}</span>
    </button>
  );
}

function Fx({ name, k }: { name: string; k: number }) {
  if (name === 'CRACK3') return <div className="fx FLASH" key={k} />;
  return <div className={`fx ${name}`} key={k} />;
}

/** The split: the phone screen shatters from the bottom centre into three shards, one life in each. */
const SHARDS: { g: Guy; clip: string; img: string; name: { left: string; top: string }; tilt: string }[] = [
  { g: 'DANIEL', clip: 'polygon(0 0, 50% 100%, 0 100%)', img: 'translate(-30%, 24%) scale(1.15)', name: { left: '17%', top: '74%' }, tilt: 'rotate(-1.6deg) translate(-4px, 2px)' },
  { g: 'THEO', clip: 'polygon(0 0, 100% 0, 50% 100%)', img: 'translate(0, -14%) scale(1.08)', name: { left: '50%', top: '24%' }, tilt: 'rotate(0.6deg) translate(0, -4px)' },
  { g: 'KAI', clip: 'polygon(100% 0, 100% 100%, 50% 100%)', img: 'translate(24%, 10%) scale(1.15)', name: { left: '83%', top: '74%' }, tilt: 'rotate(1.6deg) translate(4px, 2px)' },
];

function Split() {
  const pick = useGame((s) => s.pickSplit);
  const [picked, setPicked] = useState<Guy | null>(null);
  const choose = (g: Guy) => { if (picked) return; setPicked(g); audio.sfx('crack'); setTimeout(() => pick(g), 700); };
  return (
    <div className="screen shatter">
      {SHARDS.map((s, i) => (
        <div key={s.g} className={`glass ${picked && picked !== s.g ? 'fall' : ''} ${picked === s.g ? 'chosen' : ''}`}
          style={{ clipPath: s.clip, ['--tilt' as string]: s.tilt, animationDelay: `${0.25 + i * 0.12}s` }}
          onClick={() => choose(s.g)} role="button" aria-label={`Enter ${GUY_INFO[s.g].short}'s timeline`}>
          <div className="glass-img" style={{ transform: s.img }}><Img code={`SPLIT.${s.g}`} label={GUY_INFO[s.g].short} /></div>
          <div className="glass-img ghost" style={{ transform: `${s.img} translate(6px, -3px)` }}><Img code={`SPLIT.${s.g}`} /></div>
          <div className="glare" />
          <div className="glass-name" style={s.name}>{GUY_INFO[s.g].short}</div>
        </div>
      ))}
      <svg className="cracks" viewBox="0 0 100 100" preserveAspectRatio="none">
        <g className="main">
          <path d="M50 100 L38 78 L33 64 L21 40 L14 25 L0 0" />
          <path d="M50 100 L62 78 L68 63 L80 40 L86 26 L100 0" />
        </g>
        <g className="minor">
          <path d="M50 100 L44 96 L36 97 M50 100 L56 95 L64 96 M50 100 L50 93 L47 88" />
          <path d="M38 78 L30 80 L22 86 M33 64 L40 58 M62 78 L70 81 L78 88 M68 63 L60 57" />
          <path d="M21 40 L12 44 M80 40 L89 45 M14 25 L22 20 M86 26 L78 19 M44 96 L41 90 M56 95 L59 89" />
        </g>
      </svg>
      <div className="impact" />
    </div>
  );
}

function HubTutorial() {
  const steps = useGame((s) => s.save.run?.tutorial) ?? [];
  const close = useGame((s) => s.closeTutorial);
  const [i, setI] = useState(0);
  const step = steps[i];
  if (!step) return null;
  const [head, ...rest] = step.split(': ');
  return (
    <div className="tut">
      <div className="step" key={i}>
        <p><b>{head}.</b> {rest.join(': ')}</p>
        <div className="dots">{steps.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <button className="btn primary wide" onClick={() => (i + 1 < steps.length ? setI(i + 1) : close())}>{i + 1 < steps.length ? 'Next' : 'Got it'}</button>
      </div>
    </div>
  );
}

/** While the date scenes are made with her (or his) new look: a slow, glowing, moving nebula and one line. */
function DatePrep() {
  return (
    <div className="screen date-prep" role="status" aria-live="polite">
      <div className="nebula"><span className="n1" /><span className="n2" /><span className="n3" /><span className="n4" /></div>
      <p className="prep-text">Getting your date ready</p>
    </div>
  );
}
