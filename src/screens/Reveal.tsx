import { useEffect, useState } from 'react';
import { useGame } from '../state/store';
import { Img } from '../components/Media';
import { config, GUY_INFO, story } from '../content';
import { cachedLook, dressLook, lookKey } from '../live/looks';
import { mediaUrl } from '../components/Media';
import { audio } from '../audio/audio';

const RESULT_COPY = { HIGH: 'He loves it', PASS: 'He likes it', FAIL: 'Not quite', ANY: '' } as const;

/** The date reveal: the finished look (the live render from styling when there is one), then how he took it. */
export function Reveal() {
  const s = useGame((x) => x.save);
  const dr = s.run!.date!;
  const d = story.dates[dr.id];
  const sc = dr.score!;
  const key = lookKey(d.id, dr.worn);
  const [url, setUrl] = useState<string | null>(cachedLook(key));
  const [showCard, setShowCard] = useState(false);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => setShowCard(true), 1400);
    if (url) useGame.getState().setLive(url);
    else if (s.settings.live && s.settings.proxyUrl) {
      dressLook(s.settings.proxyUrl, d.id, mediaUrl(`LOOK.${d.id}`), {}, dr.worn, config.live.revealTimeoutMs)
        .then((u) => { if (alive) { setUrl(u); useGame.getState().setLive(u); audio.sfx('rare'); } })
        .catch(() => {});
    }
    return () => { alive = false; clearTimeout(t); };
  }, []);

  const res = sc.result;
  const color = res === 'HIGH' ? '#7dffc4' : res === 'PASS' ? '#f1cf8a' : '#ff9b9b';
  const finish = () => { useGame.getState().finishReveal(); if (res === 'HIGH') setTimeout(() => useGame.getState().say('high'), 400); };
  return (
    <div className="screen">
      <div className="reveal-img">
        {url ? <img src={url} alt="Your look" className="shot" style={{ animation: 'fadeIn 1s ease both' }} /> : <Img code={`REVEAL.${d.id}`} push />}
        <div className="vignette" />
      </div>
      {showCard && (
        d.guy ? (
          <div className="score-card slim">
            <div className="result" style={{ color }}>{RESULT_COPY[res]}</div>
            {res !== 'FAIL'
              ? <div className="chem-gain" style={{ color: GUY_INFO[d.guy].accent }}>♥ +{sc.total}</div>
              : <p className="fine">Try a different look.</p>}
            <button className="btn primary wide" onClick={finish}>{res === 'FAIL' ? 'Restyle' : 'Continue'}</button>
          </div>
        ) : (
          <div className="score-card slim">
            <button className="btn primary wide" onClick={finish}>Continue</button>
          </div>
        )
      )}
    </div>
  );
}
