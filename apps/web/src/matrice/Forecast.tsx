import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import {
  edition,
  LocalProfile,
  LocalPerson,
  socialInput,
} from '../../../../packages/shared/src/matrice/contracts';
import { cancerHorizon } from '../../../../packages/shared/src/matrice/cancer';
import GuidedAnswers from './GuidedAnswers';
import { populationLabel } from '../../../../packages/shared/src/matrice/evidence';
import { Clinical } from '../../../../packages/shared/src/matrice/evidence';
import { freshProgress } from '../../../../packages/shared/src/matrice/live';
import { Header } from '../matrix/Chrome';
import CircleCard from './CircleCard';
import Connections from './Connections';
import LiveStage from './LiveStage';
import ProfileFields from './ProfileFields';
import Report from './Report';
import { JobError, Pending, requestJob, Saved } from './reportFile';
import './forecast.css';
import './lab.css';

const blank: LocalProfile = {
  age: 0,
  reference: 'total',
  familyReference: 'none',
  status: 'never married',
  school: '',
  context: '',
  people: Array.from({ length: 5 }, () => ({
    name: '',
    age: null,
    role: 'friend',
    influence: 'current',
    note: '',
    style: '',
    candidate: false,
  })),
};
const draftSchema = z.object({
  profile: LocalProfile.innerType().extend({
    age: z.number(),
    people: z
      .array(LocalPerson.extend({ name: z.string().max(64), age: z.number().nullable() }))
      .length(5),
  }),
  seed: z.number().int().min(0).max(0xffffffff),
  clinical: Clinical.partial(),
  includeClinical: z.boolean(),
  step: z.number().int().min(0).max(5),
  flow: z.literal(2).optional(),
});
const prefix = 'matrix.public.v1.';
function read<T>(key: string, schema: z.ZodType<T>): T | null {
  try {
    const d = schema.safeParse(JSON.parse(sessionStorage.getItem(prefix + key) ?? 'null'));
    return d.success ? d.data : null;
  } catch {
    return null;
  }
}
function store(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(prefix + key);
    else sessionStorage.setItem(prefix + key, JSON.stringify(value));
  } catch {
    /* The current tab can still run without storage. */
  }
}
const peopleStep = 4,
  reviewStep = 5;
const steps = ['Basics', 'Work & study', 'Daily life', 'Relationships', 'Your people', 'Review'];
const headings = [
  'Where do we begin?',
  'What fills your week?',
  'How are you doing?',
  'Who is in your life?',
  'Who shapes your life?',
  'Ready to run?',
];
const blurbs = [
  'Start with your age. You can choose the population used for your report.',
  'Pick the answers that fit. A field of study connects your report to published graduate outcomes.',
  'A few short questions about today and a typical week. Skip any you prefer.',
  'Your dating history, friends and priorities shape the situations your agents explore.',
  'Choose five people who influence you now or did in the past. Import their chats or describe them by voice or text.',
  'Review what your five people will receive. The recorded 100-life example took about 14 minutes.',
];
const seedValue = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

export default function Forecast() {
  const navigate = useNavigate();
  const { search } = useLocation(),
    query = new URLSearchParams(search),
    showExample = query.has('example');
  const [initial] = useState(() => read('draft', draftSchema));
  const [pending, setPending] = useState<Pending | null>(() =>
    showExample ? null : read('job', Pending),
  );
  const [saved, setSaved] = useState<Saved | null>(() =>
    showExample || query.has('new') || query.has('step') || pending ? null : read('last', Saved),
  );
  const [profile, setProfile] = useState<LocalProfile>(() => {
    const p = pending?.profile ?? initial?.profile ?? structuredClone(blank);
    return {
      ...p,
      people: p.people.map((person) => ({
        ...person,
        age: person.age !== null && person.age < 0 ? null : person.age,
      })),
    };
  });
  const [seed, setSeed] = useState(() => pending?.seed ?? initial?.seed ?? seedValue());
  const [clinical, setClinical] = useState<Partial<Clinical>>(
    () => pending?.clinical ?? initial?.clinical ?? {},
  );
  const [includeClinical, setIncludeClinical] = useState(
    () => !!pending?.clinical || !!initial?.includeClinical,
  );
  const [step, setStep] = useState(
    query.get('step') === 'people'
      ? peopleStep
      : query.has('new')
        ? 0
        : initial?.flow === 2
          ? initial.step
          : ([0, peopleStep, reviewStep][initial?.step ?? 0] ?? 0),
  );
  const [dictationLanguage, setDictationLanguage] = useState(() =>
    navigator.language.toLowerCase().startsWith('fr') ? 'french' : 'english',
  );
  const [pendingImports, setPendingImports] = useState(false);
  const [dictating, setDictating] = useState<number | null>(null);
  const [consent, setConsent] = useState(false),
    [error, setError] = useState(''),
    [poll, setPoll] = useState(0);
  const [progress, setProgress] = useState(freshProgress),
    [exampleRequest, setExampleRequest] = useState<'profile' | 'report' | null>(
      showExample ? 'report' : null,
    );
  useEffect(() => {
    const entry = new URLSearchParams(search);
    if (entry.has('new') || entry.has('step')) {
      store('last', null);
      navigate('/forecast', { replace: true });
    }
  }, [search, navigate]);
  useEffect(() => {
    store('draft', { profile, seed, clinical, includeClinical, step, flow: 2 });
  }, [profile, seed, clinical, includeClinical, step]);
  useEffect(() => {
    if (!exampleRequest) return;
    const abort = new AbortController();
    setError('');
    fetch('/data/matrice-guided-example.json', { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const v = Saved.parse(await r.json());
        if (abort.signal.aborted) return;
        if (exampleRequest === 'profile') {
          setProfile(v.profile);
          setClinical(v.clinical ?? {});
          setIncludeClinical(!!v.clinical);
          setSeed(seedValue());
          setConsent(false);
          setStep(0);
          setSaved(null);
          window.scrollTo(0, 0);
        } else setSaved(v);
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setError('The example could not be opened. Try again.');
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setExampleRequest(null);
      });
    return () => abort.abort();
  }, [exampleRequest]);
  useEffect(() => {
    if (!pending) return;
    let stopped = false,
      failures = 0;
    const job = pending;
    let acknowledged = !!job.acknowledged || Date.now() - job.started >= 86400000;
    async function tick() {
      try {
        // The ticket makes a repeated launch after a reload idempotent.
        const data = await requestJob(
          job.ticket,
          acknowledged
            ? {}
            : {
                method: 'POST',
                body: JSON.stringify({ input: socialInput(job.profile, job.seed) }),
              },
        );
        if (stopped) return;
        if (!acknowledged) store('job', { ...job, acknowledged: true });
        acknowledged = true;
        failures = 0;
        if (data.state === 'failed') {
          setError(data.error);
          return;
        }
        setProgress(data.progress);
        setError('');
        if (data.state === 'complete') {
          if (data.report.seed !== job.seed)
            throw Error('The report belongs to a different simulation.');
          const result = Saved.parse({
            edition,
            profile: job.profile,
            clinical: job.clinical,
            agents: data.report,
            provider: data.provider,
            receipt: data.receipt,
            elapsedMs: data.durationMs,
            finishedAt: new Date().toISOString(),
          });
          store('last', result);
          store('job', null);
          setSaved(result);
          setPending(null);
          window.scrollTo(0, 0);
          return;
        }
        timer = setTimeout(() => void tick(), 6500);
      } catch (e) {
        if (stopped) return;
        if (++failures <= 3 && (!(e instanceof JobError) || e.status >= 500)) {
          timer = setTimeout(() => void tick(), 3000 * failures);
          return;
        }
        setError(e instanceof Error ? e.message : 'The run service could not be reached.');
      }
    }
    let timer = setTimeout(() => void tick(), 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pending, poll]);
  function change(patch: Partial<LocalProfile>) {
    setProfile((p) => ({ ...p, ...patch }));
    setError('');
    setConsent(false);
  }
  function move(n: number) {
    setError('');
    setConsent(false);
    setPendingImports(false);
    setStep(n);
    window.scrollTo(0, 0);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (step < peopleStep) {
      move(step + 1);
      return;
    }
    const health = profile.age >= 50 && includeClinical ? Clinical.safeParse(clinical) : undefined;
    if (profile.age < 18 || profile.age > 99) {
      move(0);
      setError('Complete your starting profile before continuing.');
      return;
    }
    if (health && !health.success) {
      move(2);
      setError('Complete the optional Lee questions or turn off the comparison.');
      return;
    }
    const check = LocalProfile.safeParse({
      ...profile,
      people: profile.people.map((person) => ({
        ...person,
        age: person.age !== null && person.age < 0 ? null : person.age,
      })),
      firstCancer:
        (profile.mortalityGroup ?? 'all') === 'all' &&
        profile.age < cancerHorizon &&
        profile.firstCancer === true &&
        !health?.data?.cancer,
    });
    if (!check.success) {
      move(peopleStep);
      setError(
        check.error.issues.some((x) => x.code === 'custom')
          ? 'Give each person a distinct name or alias.'
          : 'Give each of the five people a name or alias and a relationship.',
      );
      return;
    }
    if (step === peopleStep) {
      if (dictating !== null) {
        setError('Finish or cancel your dictation to review.');
        return;
      }
      if (pendingImports) {
        setError('Apply or remove the selected chat exports before continuing.');
        return;
      }
      move(reviewStep);
      return;
    }
    if (!consent) return;
    const job: Pending = {
      ticket: crypto.randomUUID(),
      profile: check.data,
      seed,
      clinical: health?.data,
      started: Date.now(),
    };
    store('job', job);
    store('last', null);
    setProgress(freshProgress());
    setPending(job);
    if (search) navigate('/forecast', { replace: true });
    window.scrollTo(0, 0);
  }
  function reset() {
    if (showExample) navigate('/forecast?new=1', { replace: true });
    setSaved(null);
    setError('');
    setConsent(false);
    setStep(0);
    store('last', null);
    window.scrollTo(0, 0);
  }
  const input =
    step === reviewStep && seed >= 0 && seed <= 0xffffffff ? socialInput(profile, seed) : undefined;
  return (
    <div className="mx mf lab-app">
      <Header />
      <main>
        {exampleRequest ? (
          <p role="status">
            {exampleRequest === 'profile'
              ? 'Opening the fictional profile…'
              : 'Opening the example report…'}
          </p>
        ) : saved ? (
          <Report saved={saved} reset={reset} />
        ) : pending ? (
          <LiveStage
            job={pending}
            progress={progress}
            error={error}
            onRetry={() => {
              setError('');
              setPoll((n) => n + 1);
            }}
            onBack={() => {
              store('job', null);
              setPending(null);
              setConsent(false);
              setError('');
              move(reviewStep);
            }}
          />
        ) : (
          <>
            <p className="guide-progress">
              Step {step + 1} of {steps.length}
            </p>
            <nav className="step-nav guided-nav" aria-label="Profile setup">
              {steps.map((name, i) => (
                <button
                  key={name}
                  disabled={i >= step}
                  aria-current={i === step ? 'step' : undefined}
                  onClick={() => move(i)}
                >
                  <b>{String(i + 1).padStart(2, '0')}</b> {name}
                </button>
              ))}
            </nav>
            <div className="setup-heading">
              <h1>{headings[step]}</h1>
              <p>{blurbs[step]}</p>
            </div>
            {step === 0 && (
              <div className="mf-tools">
                <button type="button" onClick={() => setExampleRequest('profile')}>
                  Use fictional profile
                </button>
                <Link to="/forecast?example=1">Explore example report ↗</Link>
                <label className="mf-file">
                  Open saved report
                  <input
                    type="file"
                    accept=".json"
                    aria-label="Open saved report"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      try {
                        if (f.size > 3_000_000) throw Error();
                        const v = Saved.parse(JSON.parse(await f.text()));
                        setSaved(v);
                        window.scrollTo(0, 0);
                      } catch {
                        setError('Choose a Matrix report JSON file smaller than 3 MB.');
                      }
                    }}
                  />
                </label>
              </div>
            )}
            <form onSubmit={submit}>
              {step < peopleStep && (
                <ProfileFields
                  page={step}
                  profile={profile}
                  change={change}
                  seed={seed}
                  setSeed={setSeed}
                  clinical={clinical}
                  setClinical={setClinical}
                  includeClinical={includeClinical}
                  setIncludeClinical={setIncludeClinical}
                />
              )}
              {step === peopleStep && (
                <>
                  <Connections
                    onPendingChange={setPendingImports}
                    people={profile.people}
                    onChange={(people) => change({ people })}
                  />
                  <label className="dictation-language">
                    Dictation language
                    <select
                      value={dictationLanguage}
                      onChange={(e) => setDictationLanguage(e.target.value)}
                    >
                      <option value="english">English</option>
                      <option value="french">Français</option>
                    </select>
                    <small>
                      Tap a microphone to speak for up to 30 seconds. Audio is transcribed on this
                      device. The first use downloads the speech model.
                    </small>
                  </label>
                  <div className="circle-grid">
                    {profile.people.map((p, i) => (
                      <CircleCard
                        key={i}
                        index={i}
                        language={dictationLanguage}
                        onDictating={(busy) =>
                          setDictating((active) => (busy ? i : active === i ? null : active))
                        }
                        person={p}
                        onChange={(person) =>
                          change({
                            people: profile.people.map((old, k) => (i === k ? person : old)),
                          })
                        }
                      />
                    ))}
                  </div>
                </>
              )}
              {step === reviewStep && (
                <>
                  <div className="review-grid">
                    <div>
                      <p className="lab-kicker">Starting point</p>
                      <h2>Age {profile.age}</h2>
                      <p>
                        {populationLabel(profile)} · {profile.status}
                      </p>
                    </div>
                    <div>
                      <p className="lab-kicker">Your circle</p>
                      <ul>
                        {profile.people.map((p) => (
                          <li key={p.name}>
                            <strong>{p.name}</strong>
                            <span>
                              {p.role}
                              {p.style ? ' · WhatsApp' : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <GuidedAnswers value={profile.guided} />
                  <p>
                    Age probabilities describe the selected US population. Relationships with named
                    people are fictional scenarios.
                  </p>
                  <details className="mf-preview">
                    <summary>Inspect the data sent to the agents</summary>
                    <pre>{JSON.stringify(input, null, 2)}</pre>
                  </details>
                  <label className="mf-check">
                    <input
                      type="checkbox"
                      required
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    Send the reviewed social and study answers, role notes, style counts, context
                    and seed shown above. The private result is available for 24 hours.
                  </label>
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <div className="setup-actions">
                {step > 0 && (
                  <button type="button" onClick={() => move(step - 1)}>
                    ← Back
                  </button>
                )}
                <button
                  type="submit"
                  className="lab-primary"
                  disabled={
                    (step === reviewStep && !consent) ||
                    (step === peopleStep && (pendingImports || dictating !== null))
                  }
                >
                  {
                    [
                      'Continue to work and study',
                      'Continue to daily life',
                      'Continue to relationships',
                      'Continue to your circle',
                      'Review my simulation',
                      'Run 100 lives',
                    ][step]
                  }{' '}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
