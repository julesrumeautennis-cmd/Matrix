import { useMemo, useState } from 'react';
import {
  ageLabel,
  populationLabel,
  selectedTable,
  distribution,
  leeIndex,
  lifeHistories,
  quantile,
  references,
  schools,
} from '../../../../packages/shared/src/matrice/evidence';
import { peerOf, situation } from '../../../../packages/shared/src/matrice/contracts';
import { firstCancerRisk, includesCancer } from '../../../../packages/shared/src/matrice/cancer';
import { exportReport, type Saved } from './reportFile';

import Replay from './Replay';
import GuidedAnswers from './GuidedAnswers';
import {
  agentBackground,
  profileComparisons,
} from '../../../../packages/shared/src/matrice/guided';

const pct = (n: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(100 * n) + '%';
export default function Report({ saved, reset }: { saved: Saved; reset: () => void }) {
  const { profile: p, agents: a } = saved,
    [age, setAge] = useState(Math.max(p.age, 81)),
    [index, setIndex] = useState(0);
  const lives = useMemo(() => lifeHistories(p, a), [p, a]),
    curve = useMemo(() => distribution(p.age, p.reference, p.mortalityGroup), [p]);
  const row = curve.find((r) => r.age === age)!,
    selected = lives[index]!,
    s = situation(a.seed, selected.id, agentBackground(p.guided));
  const groups = Array.from({ length: Math.floor(100 / 5) - Math.floor(p.age / 5) + 1 }, (_, i) => {
    const from = Math.max(p.age, (Math.floor(p.age / 5) + i) * 5),
      to = Math.min(100, (Math.floor(p.age / 5) + i) * 5 + 4);
    const prob = curve
      .filter((r) => r.age >= from && r.age <= to)
      .reduce((sum, r) => sum + r.mass, 0);
    const count = lives.filter((l) => l.deathAge >= from && l.deathAge <= to).length;
    return { from, to, prob, count };
  });
  const max = Math.max(...groups.map((b) => Math.max(b.prob, b.count / a.size)));
  const modelTurns = a.worlds.reduce(
    (sum, w) =>
      sum +
      w.turns.reduce(
        (v, t) => v + Number(t.offerSource === 'model') + Number(t.replySource === 'model'),
        0,
      ),
    0,
  );
  const marriages = lives.filter((l) => l.marriage !== null),
    divorces = lives.filter((l) => l.divorce !== null),
    exposed = p.status === 'married' ? lives : marriages;
  const clinical = leeIndex(p.age, saved.clinical),
    school = schools[p.school];
  const partners = [...new Set(marriages.map((l) => l.partner))]
    .map((name) => ({ name, count: marriages.filter((l) => l.partner === name).length }))
    .sort((a, b) => b.count - a.count);
  function save() {
    const uri = URL.createObjectURL(
      new Blob([JSON.stringify(exportReport(saved), null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = uri;
    link.download = 'matrice-report-' + a.seed + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(uri), 1000);
  }
  return (
    <article className="mf-report">
      <div className="mf-title">
        <div>
          <p className="mf-eyebrow">
            {saved.fictionalExample ? 'Fictional benchmark' : 'Life report'} · seed {a.seed}
          </p>
          <h1>A hundred possible lives.</h1>
          {p.context && <p>{p.context}</p>}
        </div>
        <div className="mf-actions">
          <button onClick={save}>Download report</button>{' '}
          <button onClick={() => window.print()}>Print / PDF</button>
        </div>
      </div>
      <div className="report-summary">
        <div>
          <span>Lives simulated</span>
          <strong>{lives.length}</strong>
        </div>
        <div>
          <span>Population median age at death</span>
          <strong>{ageLabel(quantile(curve, 0.5))}</strong>
        </div>
        <div>
          <span>Agent decisions from Qwen</span>
          <strong>
            {modelTurns.toLocaleString()} <small>/ 1,000</small>
          </strong>
        </div>
      </div>
      <section>
        <h2>Age at death</h2>
        <p>
          US 2024 period table · {populationLabel(p)} · alive at {p.age}. The median age at death is{' '}
          <strong>{ageLabel(quantile(curve, 0.5))}</strong>. The middle 80% of this distribution
          falls between ages{' '}
          <strong>
            {ageLabel(quantile(curve, 0.1))} and {ageLabel(quantile(curve, 0.9))}
          </strong>
          . <a href={references.mortality}>NCHS life tables</a> ·{' '}
          <a href={selectedTable(p.reference, p.mortalityGroup).source}>Selected table (XLSX)</a>
        </p>
        <div className="mf-key">
          <i />
          Population probability <i />
          Share of simulated lives
        </div>
        <div className="mf-plot">
          <div className="mf-axis" aria-hidden="true">
            <small>{pct(max)}</small>
            <small>{pct(max / 2)}</small>
            <small>0%</small>
          </div>
          <div className="mf-bars" aria-label="Five-year age distribution">
            {groups.map((b) => (
              <button
                type="button"
                key={b.from}
                aria-label={`Ages ${b.from} to ${ageLabel(b.to)}: ${pct(b.prob)} table, ${b.count} lives`}
                title={`${ageLabel(b.from)}–${ageLabel(b.to)} · ${pct(b.prob)} · ${b.count} lives`}
                onClick={() => setAge(b.from)}
              >
                <span>
                  <i style={{ height: (100 * b.prob) / max + '%' }} />
                  <i style={{ height: (100 * b.count) / a.size / max + '%' }} />
                </span>
                <small>{ageLabel(b.from)}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="mf-age">
          <label>
            Inspect one age
            <select
              aria-label="Inspect one age"
              value={age}
              onChange={(e) => setAge(+e.target.value)}
            >
              {curve.map((r) => (
                <option key={r.age} value={r.age}>
                  {ageLabel(r.age)}
                </option>
              ))}
            </select>
          </label>
          <p>
            <strong>{pct(row.mass)}</strong> in the table ·{' '}
            <strong>
              {lives.filter((l) => l.deathAge === age).length} / {a.size}
            </strong>{' '}
            simulated lives{' '}
            {age === 100
              ? 'reach age 100 or later.'
              : `end between birthdays ${age} and ${age + 1}.`}
          </p>
        </div>
        <small>
          {age < 100 &&
            `Among people who reach ${age}, the table gives ${pct(row.qx)} for the following year. `}
          For this age, the Monte Carlo standard error is{' '}
          {(100 * Math.sqrt((row.mass * (1 - row.mass)) / a.size)).toFixed(2)} percentage points at
          100 draws. The curve uses your starting age and selected population. It describes deaths
          under US 2024 rates. Family and social answers inform the stories. The final band covers
          age 100 and older.
        </small>
        {includesCancer(p) && (
          <p>
            <strong>First cancer diagnosis before 85</strong> ·{' '}
            {pct(firstCancerRisk(p.reference, p.age))} in the population model,{' '}
            {lives.filter((l) => l.firstCancer !== null).length} of {a.size} simulated lives. This
            scenario starts cancer-free at age {p.age} and ends at death or the 85th birthday.{' '}
            <a href={references.cancer}>NCI SEER</a>
          </p>
        )}
      </section>
      <section>
        <h2>Studies and your profile</h2>
        {profileComparisons(p.guided, p.age).map((row) => (
          <div className="evidence-entry" key={row.label}>
            <h3>{row.label}</h3>
            <p>
              {row.detail} <a href={row.source}>{row.publisher}</a>
            </p>
          </div>
        ))}
        {p.guided && (
          <details>
            <summary>Your guided answers</summary>
            <GuidedAnswers value={p.guided} />
          </details>
        )}
        <p>
          {p.status === 'never married' && p.familyReference !== 'none' && p.age < 40
            ? `${marriages.length} of ${a.size} lives include a first marriage before age 40. The selected NSFG ${p.familyReference}’s reference covers first opposite-sex marriages.`
            : p.status === 'married'
              ? 'All lives start with an existing marriage.'
              : 'First marriage is outside the selected reference or observation window.'}{' '}
          <a href={references.marriage}>NSFG</a>
        </p>
        {exposed.length > 0 && (
          <p>
            {divorces.length} of {exposed.length} married trajectories include a divorce before
            death or the age-100 observation limit. The modeled annual rate varies with age.{' '}
            <a href={references.divorce}>ACS divorce rates</a>
          </p>
        )}
        {partners.length > 0 && (
          <details open>
            <summary>Fictional partner scenarios</summary>
            <ul>
              {partners.map((v) => (
                <li key={v.name}>
                  {v.name} · {v.count} of {a.size} lives ({v.count} of {marriages.length} simulated
                  marriages)
                </li>
              ))}
            </ul>
            <small>
              You nominate eligible adults. The scenario gives more weight to supportive choices
              already made by the time of marriage. These counts describe a story rule.
            </small>
          </details>
        )}
        {school && (
          <p>
            <strong>
              {school.name} ·{' '}
              {school.median.toLocaleString('en-US', {
                style: 'currency',
                currency: 'USD',
                maximumFractionDigits: 0,
              })}
            </strong>{' '}
            median annual earnings ten years after entry, among federally aided students working and
            no longer enrolled. Source release of November 2026.{' '}
            <a href={'https://collegescorecard.ed.gov/school/?' + p.school}>College Scorecard</a>
          </p>
        )}
        {clinical && (
          <p>
            <strong>{clinical.fourYearRisk}</strong> four-year all-cause mortality in the historical
            Lee validation score group ({clinical.points} points). The eligible cohort comprised US
            community-dwelling adults aged 50 and older.{' '}
            <a href={references.clinical}>UCSF ePrognosis</a>
          </p>
        )}
      </section>
      <section>
        <div className="mf-title">
          <h2>
            Inside one life
            <span className="mf-print-only"> · {String(selected.id).padStart(3, '0')}</span>
          </h2>
          <label>
            Life
            <select aria-label="Life" value={index} onChange={(e) => setIndex(+e.target.value)}>
              {lives.map((l, i) => (
                <option key={l.id} value={i}>
                  {String(l.id).padStart(3, '0')}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          <strong>Age at death {ageLabel(selected.deathAge)}</strong>
          {selected.marriage !== null
            ? ` · first marriage at ${Math.floor(selected.marriage)} with ${selected.partner}`
            : ''}
          {selected.divorce !== null ? ` · divorce at ${Math.floor(selected.divorce)}` : ''}
          {selected.firstCancer !== null
            ? ` · first cancer diagnosis at ${Math.floor(selected.firstCancer)}`
            : ''}
        </p>
        <p>
          At {p.age}, {s.scene.charAt(0).toLowerCase() + s.scene.slice(1)} At {selected.secondAge},{' '}
          {s.development.charAt(0).toLowerCase() + s.development.slice(1)}
        </p>
        <Replay
          key={selected.id}
          report={a}
          background={agentBackground(p.guided)}
          people={p.people}
          index={index}
          age={p.age}
          nextAge={selected.secondAge}
        />
        <details className="full-exchanges">
          <summary>Read all ten exchanges and their provenance</summary>
          {p.people.map((person, i) => {
            const t = selected.turns[i]!,
              peer = peerOf(i, s.rotation),
              to = (i + 5 - s.rotation) % 5;
            return (
              <div className="mf-exchange" key={i}>
                <h3>
                  {person.name}{' '}
                  <small>
                    {person.influence === 'remembered' ? 'remembered perspective' : person.role}
                  </small>
                </h3>
                <p>
                  To {p.people[to]!.name} · “{a.voices[i]!.offer[t.offer]}”{' '}
                  <small>
                    Decision {t.offerSource} · wording {a.voices[i]!.source}
                  </small>
                </p>
                <p>
                  Reply to {p.people[peer]!.name} · “{a.voices[i]!.reply[t.reply]}”{' '}
                  <small>
                    Decision {t.replySource} · wording {a.voices[i]!.source}
                  </small>
                </p>
              </div>
            );
          })}
        </details>
      </section>
      <section>
        <h2>Run receipt</h2>
        <p>
          {a.model} · {modelTurns.toLocaleString()} model decisions ·{' '}
          {(1000 - modelTurns).toLocaleString()} fallback decisions · {a.usage.calls} inference
          calls ({a.usage.retries} retries). The model wrote{' '}
          {a.voices.filter((v) => v.source === 'model').length} of five dialogue sets and reused
          their lines across lives.
        </p>
        <p>
          {a.usage.inputTokens.toLocaleString()} input and {a.usage.outputTokens.toLocaleString()}{' '}
          output tokens. {Math.round(a.usage.inferenceMs / 1000)} seconds of combined agent
          processing, {Math.round(saved.elapsedMs / 1000)} seconds to completion.{' '}
          {saved.provider ? (
            <>
              Hosted by Vercel Sandbox · receipt <code>{saved.receipt}</code>.
            </>
          ) : saved.fictionalExample ? (
            'Recorded hosted benchmark on a fictional profile.'
          ) : (
            <a href={saved.url}>GitHub job</a>
          )}
        </p>
      </section>
      <button type="button" onClick={reset}>
        Back to setup
      </button>
    </article>
  );
}
