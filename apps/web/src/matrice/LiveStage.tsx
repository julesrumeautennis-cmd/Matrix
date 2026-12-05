import { useEffect, useState } from 'react';
import type { Progress } from '../../../../packages/shared/src/matrice/live';
import type { Pending } from './reportFile';
import LifeLines from './LifeLines';
export default function LiveStage({
  job,
  progress,
  error,
  onRetry,
  onBack,
}: {
  job: Pending;
  progress: Progress;
  error: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.max(0, Math.floor((now - job.started) / 1000));
  const count = progress.lanes.reduce((a, b) => a + b, 0);
  const headline = {
    starting: 'Opening your world.',
    voices: 'Finding their voices.',
    exchanges: 'A hundred lives unfold.',
    complete: 'Gathering your report.',
  }[progress.phase];
  return (
    <section className="live-stage">
      <p className="lab-kicker">
        <i /> Simulation in progress
      </p>
      <h1>{headline}</h1>
      <p className="live-intro">
        Five agents are working through your scenarios. You can refresh this tab and return to the
        same run.
      </p>
      <div className="live-layout">
        <LifeLines lanes={progress.lanes} />
        <aside className="live-panel">
          <div className="live-tally">
            <span>Elapsed</span>
            <strong>
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </strong>
          </div>
          <div className="live-tally">
            <span>Voices ready</span>
            <strong>{progress.voices} / 5</strong>
          </div>
          <div className="live-tally">
            <span>Decisions processed</span>
            <strong>{count.toLocaleString()} / 1,000</strong>
          </div>
          <progress aria-label="Agent decisions processed" max={1000} value={count} />
          <p className="lab-code">YOUR FIVE PEOPLE</p>
          <ul className="live-cast">
            {job.profile.people.map((p, i) => (
              <li key={i} data-ready={i < progress.voices}>
                <i />
                {p.name} <small>{p.role}</small>
              </li>
            ))}
          </ul>
        </aside>
      </div>
      <p role="status">
        {progress.phase === 'starting'
          ? 'Starting an isolated model session.'
          : progress.phase === 'voices'
            ? 'Each agent is writing its dialogue set.'
            : 'Each strand advances when a batch of agent decisions returns.'}
      </p>
      {error && (
        <div className="job-error">
          <p role="alert">{error}</p>
          <button onClick={onRetry}>Check same run</button>{' '}
          <button onClick={onBack}>Return to setup</button>
        </div>
      )}
    </section>
  );
}
