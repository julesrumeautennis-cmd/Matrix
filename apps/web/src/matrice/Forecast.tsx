import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  edition,
  LocalProfile,
  socialInput,
  syntheticProfile,
  type LocalPerson,
} from '../../../../packages/shared/src/matrice/contracts';
import { cancerHorizon } from '../../../../packages/shared/src/matrice/cancer';
import { Clinical, clinicalQuestions } from '../../../../packages/shared/src/matrice/evidence';
import { Header } from '../matrix/Chrome';
import CircleCard from './CircleCard';
import SchoolPicker from './SchoolPicker';
import Report from './Report';
import { Pending, requestJob, Saved } from './reportFile';
import './forecast.css';
const blank: LocalProfile = {
  age: 0,
  reference: 'total',
  familyReference: 'none',
  status: 'never married',
  school: '',
  context: '',
  people: Array.from({ length: 5 }, () => ({
    name: '',
    age: -1,
    role: 'friend',
    influence: 'current',
    note: '',
    style: '',
    candidate: false,
  })),
};
const storageKey = 'matrice.pending.v1';
function pendingFromTab() {
  try {
    const r = Pending.safeParse(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null'));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}
function remember(p: Pending | null) {
  try {
    if (p) sessionStorage.setItem(storageKey, JSON.stringify(p));
    else sessionStorage.removeItem(storageKey);
  } catch {
    /* The open tab still owns its job. */
  }
}
const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
function ClinicalFields({
  value,
  onChange,
}: {
  value: Partial<Clinical>;
  onChange: (a: Partial<Clinical>) => void;
}) {
  return (
    <fieldset>
      <legend>Four-year Lee index</legend>
      <p>
        For US community-dwelling adults aged 50 and older. Answers stay in this browser. Complete
        every item to include the historical score group in your report.
      </p>
      <label className="mf-check">
        <input
          required
          type="checkbox"
          checked={!!value.communityUS}
          onChange={(e) => onChange({ ...value, communityUS: e.target.checked ? true : undefined })}
        />
        I live in the United States in a community setting.
      </label>
      <div className="mf-fields">
        <label>
          Sex used by this study
          <select
            required
            value={value.sex ?? ''}
            onChange={(e) => onChange({ ...value, sex: e.target.value as Clinical['sex'] })}
          >
            <option value="">Select</option>
            <option>female</option>
            <option>male</option>
          </select>
        </label>
        {Object.entries(clinicalQuestions).map(([key, label]) => {
          const k = key as keyof typeof clinicalQuestions;
          return (
            <label key={k}>
              {label}
              <select
                required
                value={value[k] === undefined ? '' : value[k] ? 'yes' : 'no'}
                onChange={(e) =>
                  onChange({
                    ...value,
                    [k]: e.target.value === '' ? undefined : e.target.value === 'yes',
                  })
                }
              >
                <option value="">Select</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
export default function Forecast() {
  const [pending, setPending] = useState<Pending | null>(pendingFromTab),
    [saved, setSaved] = useState<Saved | null>(null);
  const [profile, setProfile] = useState<LocalProfile>(
      () => pending?.profile ?? structuredClone(blank),
    ),
    [seed, setSeed] = useState(() => pending?.seed ?? freshSeed());
  const [clinical, setClinical] = useState<Partial<Clinical>>({}),
    [includeClinical, setIncludeClinical] = useState(false),
    [consent, setConsent] = useState(false);
  const [code, setCode] = useState(''),
    [poll, setPoll] = useState(0),
    [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [formKey, setFormKey] = useState(0);
  const lock = useRef(false);
  const submission = useRef<{ signature: string; ticket: string; started: number }>();
  useEffect(() => {
    if (!pending) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const current = pending;
    let failures = 0;
    async function tick() {
      try {
        const q = new URLSearchParams({ ticket: current.ticket });
        if (current.id) q.set('id', String(current.id));
        const d = await requestJob('/api/matrice?' + q, code, { signal: abort.signal });
        if (abort.signal.aborted) return;
        failures = 0;
        if (d.state === 'failed') {
          setError(d.error ?? 'The hosted job failed.');
          setStatus('Job ended');
          return;
        }
        if (d.state === 'complete') {
          if (!d.report || d.report.seed !== current.seed || !d.url)
            throw Error('The returned report did not match this run.');
          const result = Saved.parse({
            edition,
            profile: current.profile,
            clinical: current.clinical,
            agents: d.report,
            url: d.url,
            elapsedMs: d.durationMs ?? Date.now() - current.started,
            finishedAt: new Date().toISOString(),
          });
          setSaved(result);
          remember(null);
          setPending(null);
          setError('');
          window.scrollTo(0, 0);
          return;
        }
        setStatus(
          d.state === 'queued' ? 'Waiting for the GitHub runner' : 'Running five agents on GitHub',
        );
        if (!current.id && d.id) {
          const updated = { ...current, id: d.id, url: d.url };
          remember(updated);
          setPending(updated);
          return;
        }
        timer = setTimeout(() => void tick(), 6500);
      } catch (e) {
        if (abort.signal.aborted) return;
        const message = e instanceof Error ? e.message : 'The job could not be read.';
        if (++failures <= 3 && !message.includes('access code')) {
          setStatus('Reconnecting to the same job');
          timer = setTimeout(() => void tick(), 3000 * failures);
        } else setError(message);
      }
    }
    void tick();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [pending, code, poll]);
  function change(patch: Partial<LocalProfile>) {
    setProfile((p) => ({ ...p, ...patch }));
    setConsent(false);
    setError('');
  }
  function setSeat(i: number, value: LocalPerson) {
    change({ people: profile.people.map((v, k) => (i === k ? value : v)) });
  }
  async function launch(e: FormEvent) {
    e.preventDefault();
    if (lock.current || !consent) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const health = profile.age >= 50 && includeClinical ? Clinical.parse(clinical) : undefined;
      const p = LocalProfile.parse({
        ...profile,
        firstCancer: profile.age < cancerHorizon && profile.firstCancer === true && !health?.cancer,
      });
      const input = socialInput(p, seed);
      const signature = JSON.stringify(input);
      if (submission.current?.signature !== signature)
        submission.current = { signature, ticket: crypto.randomUUID(), started: Date.now() };
      const { ticket, started } = submission.current;
      const current: Pending = { ticket, profile: p, clinical: health, seed, started };
      const d = await requestJob('/api/matrice', code, {
        method: 'POST',
        body: JSON.stringify({ ticket, input }),
      });
      const next = { ...current, id: d.id, url: d.url };
      remember(next);
      submission.current = undefined;
      setPending(next);
      setStatus('Queued');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not launch this run.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function openReport(read: () => Promise<unknown>) {
    setError('');
    try {
      const r = Saved.parse(await read());
      setSaved(r);
      window.scrollTo(0, 0);
    } catch {
      setError('That report could not be opened. Choose a Matrice report from this edition.');
    }
  }
  function example() {
    setProfile(structuredClone(syntheticProfile));
    setSeed(240412);
    setConsent(false);
    setIncludeClinical(false);
    setClinical({});
    setError('');
    setFormKey((k) => k + 1);
  }
  const access = (
    <details>
      <summary>Hosted server access</summary>
      <label>
        Server access code
        <input
          type="password"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <small>The local app uses your signed-in GitHub CLI.</small>
    </details>
  );
  return (
    <div className="mx mf">
      <Header />
      <main>
        {saved ? (
          <Report
            saved={saved}
            reset={() => {
              setSaved(null);
              setConsent(false);
            }}
          />
        ) : pending ? (
          <section className="mf-wait">
            <p className="mf-eyebrow">100 lives · 5 people</p>
            <h1>{status || 'Opening your run'}</h1>
            <p>
              Two exchanges per person in each life. This tab can be refreshed while the job runs.
            </p>
            {pending.url && (
              <p>
                <a href={pending.url}>View the GitHub job</a>
              </p>
            )}
            {error && (
              <>
                <p role="alert">{error}</p>
                {access}
                <button
                  onClick={() => {
                    setError('');
                    setPoll((x) => x + 1);
                  }}
                >
                  Check same job
                </button>{' '}
                <button
                  onClick={() => {
                    remember(null);
                    setPending(null);
                    setConsent(false);
                    setError('');
                  }}
                >
                  Return to setup
                </button>
              </>
            )}
          </section>
        ) : (
          <>
            <div className="mf-title">
              <div>
                <h1>Your life, a hundred ways.</h1>
                <p>
                  Five people, two conversations in each life, and a population table you can
                  inspect age by age.
                </p>
              </div>
            </div>
            <div className="mf-tools">
              <button type="button" onClick={example}>
                Use fictional profile
              </button>
              <button
                type="button"
                onClick={() =>
                  void openReport(async () => {
                    const r = await fetch('/data/matrice-benchmark.json');
                    if (!r.ok) throw Error();
                    return r.json();
                  })
                }
              >
                Read the verified example
              </button>
              <label className="mf-file">
                Open saved report
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f && f.size < 3_000_000)
                      void openReport(async () => JSON.parse(await f.text()));
                    else if (f) setError('Choose a report smaller than 3 MB.');
                  }}
                />
              </label>
            </div>
            <form onSubmit={launch} key={formKey}>
              <fieldset>
                <legend>Your starting point</legend>
                <div className="mf-fields">
                  <label>
                    Current age
                    <input
                      required
                      type="number"
                      min="18"
                      max="99"
                      value={profile.age || ''}
                      onChange={(e) => change({ age: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    US mortality reference
                    <select
                      value={profile.reference}
                      onChange={(e) =>
                        change({ reference: e.target.value as LocalProfile['reference'] })
                      }
                    >
                      <option value="total">All US residents</option>
                      <option value="female">Female population</option>
                      <option value="male">Male population</option>
                    </select>
                  </label>
                  <label>
                    Marital history
                    <select
                      value={profile.status}
                      onChange={(e) => change({ status: e.target.value as LocalProfile['status'] })}
                    >
                      {['never married', 'married', 'previously married'].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    First-marriage reference
                    <select
                      disabled={profile.status !== 'never married' || profile.age >= 40}
                      value={profile.familyReference}
                      onChange={(e) =>
                        change({
                          familyReference: e.target.value as LocalProfile['familyReference'],
                        })
                      }
                    >
                      <option value="none">Skip first-marriage scenarios</option>
                      <option value="women">NSFG · women</option>
                      <option value="men">NSFG · men</option>
                    </select>
                  </label>
                  <SchoolPicker
                    selected={profile.school}
                    onChange={(school) => change({ school })}
                  />
                  <label>
                    Run seed
                    <input
                      type="number"
                      min="0"
                      max="4294967295"
                      required
                      value={seed}
                      onChange={(e) => {
                        setSeed(Number(e.target.value));
                        setConsent(false);
                      }}
                    />
                  </label>
                </div>
                <p>
                  US period rates apply throughout the statistical simulation. The optional NSFG
                  reference describes first opposite-sex marriages before age 40. The simulation
                  follows one marriage and any subsequent divorce.
                </p>
                <label>
                  What shapes your daily life?
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={profile.context}
                    onChange={(e) => change({ context: e.target.value })}
                    placeholder="Work, study, family background, exercise or habits to use in the stories."
                  />
                </label>
                {profile.age >= 18 && profile.age < cancerHorizon && (
                  <label className="mf-check">
                    <input
                      type="checkbox"
                      checked={
                        !!profile.firstCancer &&
                        !(profile.age >= 50 && includeClinical && clinical.cancer)
                      }
                      disabled={profile.age >= 50 && includeClinical && clinical.cancer}
                      onChange={(e) => change({ firstCancer: e.target.checked })}
                    />
                    I have never been diagnosed with invasive cancer. Include first-diagnosis
                    scenarios before age 85.
                  </label>
                )}
                {profile.age >= 50 && (
                  <label className="mf-check">
                    <input
                      type="checkbox"
                      checked={includeClinical}
                      onChange={(e) => setIncludeClinical(e.target.checked)}
                    />
                    Include the optional four-year clinical comparison
                  </label>
                )}
              </fieldset>
              {profile.age >= 50 && includeClinical && (
                <ClinicalFields value={clinical} onChange={setClinical} />
              )}
              <h2>Your five people</h2>
              <p>
                Give each person a label and a few words about their personality. A past influence
                can appear as remembered advice.
              </p>
              {profile.people.map((v, i) => (
                <CircleCard index={i} key={i} person={v} onChange={(val) => setSeat(i, val)} />
              ))}
              <details className="mf-preview">
                <summary>Preview what goes to the private runner</summary>
                <pre>
                  {JSON.stringify(
                    {
                      context: profile.context,
                      cards: profile.people.map(({ role, influence, note, style }) => ({
                        role,
                        influence,
                        note,
                        style,
                      })),
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
              {access}
              <label className="mf-check">
                <input
                  required
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                I agree to send these role notes, style counts, scenario context and seed to this
                private GitHub repository. Its collaborators can read job inputs. The exported chat
                stays in this browser.
              </label>
              {error && <p role="alert">{error}</p>}
              <button className="mf-launch" disabled={busy || !consent}>
                {busy ? 'Starting…' : 'Run 100 lives'} <span aria-hidden="true">→</span>
              </button>
            </form>
            <footer>
              <Link to="/you">Open the original Matrix film setup</Link>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
