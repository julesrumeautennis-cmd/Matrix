import type { Background } from '../../../../packages/shared/src/matrice/guided';
import { useEffect, useState } from 'react';
import {
  peerOf,
  situation,
  type AgentReport,
  type LocalPerson,
} from '../../../../packages/shared/src/matrice/contracts';

export default function Replay({
  report,
  people,
  index,
  age,
  nextAge,
  background,
}: {
  report: AgentReport;
  people: LocalPerson[];
  index: number;
  age: number;
  nextAge: number;
  background?: Background;
}) {
  const [frame, setFrame] = useState(0),
    [playing, setPlaying] = useState(false);
  const life = report.worlds[index]!,
    scene = situation(report.seed, life.id, background);
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => {
      if (frame === 9) setPlaying(false);
      else setFrame((n) => n + 1);
    }, 2800);
    return () => clearTimeout(id);
  }, [playing, frame]);
  const offer = frame < 5,
    seat = frame % 5;
  const sender = people[seat]!,
    recipient = offer ? (seat + 5 - scene.rotation) % 5 : peerOf(seat, scene.rotation);
  const turn = life.turns[seat]!,
    voice = report.voices[seat]!;
  const phase = offer ? 'offer' : 'reply',
    line = voice[phase][turn[phase]];
  const direction = offer ? 'Offer' : 'Reply';
  function seek(n: number) {
    setPlaying(false);
    setFrame(n);
  }
  return (
    <div className="replay">
      <div className="replay-head">
        <span className="lab-code">EXCHANGE {String(frame + 1).padStart(2, '0')} / 10</span>
        <span>Age {offer ? age : nextAge}</span>
      </div>
      <div className="replay-scene">
        <div className="replay-people" aria-label="Select a voice">
          {people.map((p, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={i === seat}
              onClick={() => seek((offer ? 0 : 5) + i)}
            >
              <i />
              {p.name}
            </button>
          ))}
        </div>
        <div className="replay-text" key={frame}>
          <p className="lab-code">
            {sender.name} → {people[recipient]!.name} · {direction}
          </p>
          {!offer && (
            <small>
              In response to “{report.voices[recipient]!.offer[life.turns[recipient]!.offer]}”
            </small>
          )}
          <blockquote>“{line}”</blockquote>
          <small>
            Decision from {turn[offer ? 'offerSource' : 'replySource']} · wording from{' '}
            {voice.source}
          </small>
        </div>
      </div>
      <div className="replay-controls">
        <button
          type="button"
          onClick={() => {
            if (!playing && frame === 9) setFrame(0);
            setPlaying((v) => !v);
          }}
        >
          {playing ? 'Pause' : 'Play'} replay
        </button>
        <label>
          <span className="lab-code">Exchange</span>
          <input
            type="range"
            aria-label="Exchange"
            min={1}
            max={10}
            value={frame + 1}
            onChange={(e) => seek(Number(e.target.value) - 1)}
          />
        </label>
      </div>
    </div>
  );
}
