import { type LocalProfile } from '../../../../packages/shared/src/matrice/contracts';
import { Clinical, clinicalQuestions } from '../../../../packages/shared/src/matrice/evidence';
import { cancerHorizon } from '../../../../packages/shared/src/matrice/cancer';
import SchoolPicker from './SchoolPicker';
import {
  activities,
  degrees,
  birthRegions,
  childhoodHouseholds,
  households,
  datingOptions,
  priorities,
  supportOptions,
  populationGroups,
  majorNames,
  majorBenchmark,
  type Guided,
  type PopulationGroup,
} from '../../../../packages/shared/src/matrice/guided';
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
function Pick<T extends string>({
  label,
  options,
  value,
  set,
}: {
  label: string;
  options: readonly T[];
  value?: T;
  set: (v: T | undefined) => void;
}) {
  return (
    <label>
      {label}
      <select value={value ?? ''} onChange={(e) => set(options.find((x) => x === e.target.value))}>
        <option value="">Choose or skip</option>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Amount({
  label,
  value,
  set,
  max,
  step = 1,
}: {
  label: string;
  value?: number;
  set: (v: number | undefined) => void;
  max: number;
  step?: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={0}
        max={max}
        step={step}
        value={value ?? ''}
        placeholder="Optional"
        onChange={(e) => set(e.target.value === '' ? undefined : Number(e.target.value))}
      />
    </label>
  );
}
export default function ProfileFields({
  page,
  profile,
  change,
  seed,
  setSeed,
  clinical,
  setClinical,
  includeClinical,
  setIncludeClinical,
}: {
  page: number;
  profile: LocalProfile;
  change: (v: Partial<LocalProfile>) => void;
  seed: number;
  setSeed: (n: number) => void;
  clinical: Partial<Clinical>;
  setClinical: (v: Partial<Clinical>) => void;
  includeClinical: boolean;
  setIncludeClinical: (v: boolean) => void;
}) {
  const g = profile.guided ?? {};
  const answer = (patch: Partial<Guided>) => change({ guided: { ...g, ...patch } });
  const national = (profile.mortalityGroup ?? 'all') === 'all';
  if (page === 0)
    return (
      <fieldset className="question-panel">
        <legend>Your starting point</legend>
        <div className="mf-fields">
          <label>
            Current age
            <input
              type="number"
              required
              min={18}
              max={99}
              value={profile.age || ''}
              onChange={(e) => change({ age: Number(e.target.value) })}
            />
          </label>
          <Pick
            label="Where do you live now?"
            options={['United States', 'Outside the US'] as const}
            value={g.residence}
            set={(residence) => answer({ residence })}
          />
        </div>
        <details>
          <summary>Add your family background</summary>
          <div className="mf-fields">
            <Pick
              label="Where were you born?"
              options={birthRegions}
              value={g.birthRegion}
              set={(birthRegion) => answer({ birthRegion })}
            />
            <Pick
              label="Who did you grow up with most of the time?"
              options={childhoodHouseholds}
              value={g.grewUpWith}
              set={(grewUpWith) => answer({ grewUpWith })}
            />
          </div>
        </details>
        <details>
          <summary>Choose a US population for the age comparison</summary>
          <p>
            The default includes all US residents. You can choose a published group yourself. Each
            table follows people alive at your current age under US 2024 rates.
          </p>
          <div className="mf-fields">
            <label>
              Population sex table
              <select
                value={profile.reference}
                onChange={(e) => change({ reference: e.target.value as LocalProfile['reference'] })}
              >
                <option value="total">All sexes</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </label>
            <label>
              Published race and Hispanic-origin group
              <select
                value={profile.mortalityGroup ?? 'all'}
                onChange={(e) =>
                  change({
                    mortalityGroup: e.target.value as PopulationGroup,
                    firstCancer: e.target.value === 'all' ? profile.firstCancer : false,
                  })
                }
              >
                {Object.entries(populationGroups).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <small>
            These are statistical population groups used by NCHS. The selection stays on this
            device.
          </small>
        </details>
        <details>
          <summary>Reproduce a previous population sample</summary>
          <label>
            Simulation seed
            <input
              type="number"
              min={0}
              max={4294967295}
              required
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
            />
          </label>
        </details>
      </fieldset>
    );
  if (page === 1) {
    const major = majorBenchmark(g.major);
    return (
      <fieldset className="question-panel">
        <legend>Work and education</legend>
        <div className="mf-fields">
          <Pick
            label="What do you spend most weekdays doing?"
            options={activities}
            value={g.activity}
            set={(activity) =>
              answer({
                activity,
                internationalStudent: activity?.includes('Studying')
                  ? g.internationalStudent
                  : undefined,
              })
            }
          />
          <Pick
            label="Which qualification are you pursuing or have you earned?"
            options={degrees}
            value={g.degree}
            set={(degree) => answer({ degree })}
          />
          <Pick
            label="What is your field of study?"
            options={majorNames}
            value={g.major}
            set={(major) => answer({ major })}
          />
          {g.activity?.includes('Studying') && (
            <Pick
              label="Are you studying outside your home country?"
              options={['Yes', 'No'] as const}
              value={
                g.internationalStudent === undefined
                  ? undefined
                  : g.internationalStudent
                    ? 'Yes'
                    : 'No'
              }
              set={(v) =>
                answer({ internationalStudent: v === undefined ? undefined : v === 'Yes' })
              }
            />
          )}
          <Amount
            label="How many hours of paid work do you do in a typical week?"
            value={g.workHours}
            max={168}
            set={(workHours) => answer({ workHours })}
          />
          <SchoolPicker selected={profile.school} onChange={(school) => change({ school })} />
        </div>
        {major && (
          <p className="question-insight">
            <strong>
              {g.major} · ${major.early.toLocaleString('en-US')}
            </strong>{' '}
            median annual pay in the US, ages 22–27, full-time bachelor’s graduates outside school.{' '}
            <a href="https://www.newyorkfed.org/research/college-labor-market#--:explore:outcomes-by-major">
              New York Fed · 2024 ACS
            </a>
          </p>
        )}
      </fieldset>
    );
  }
  if (page === 2)
    return (
      <>
        <fieldset className="question-panel">
          <legend>Your day-to-day life</legend>
          <div className="mf-fields">
            <label>
              How happy do you feel right now?
              <select
                value={g.happiness ?? ''}
                onChange={(e) =>
                  answer({ happiness: e.target.value === '' ? undefined : Number(e.target.value) })
                }
              >
                <option value="">Choose or skip</option>
                {Array.from({ length: 11 }, (_, i) => (
                  <option key={i} value={i}>
                    {i}
                    {i === 0 ? ' · Not at all happy' : i === 10 ? ' · Completely happy' : ''}
                  </option>
                ))}
              </select>
            </label>
            <Pick
              label="Who do you live with?"
              options={households}
              value={g.household}
              set={(household) => answer({ household })}
            />
            <Amount
              label="How many hours do you usually sleep?"
              max={24}
              step={0.5}
              value={g.sleepHours}
              set={(sleepHours) => answer({ sleepHours })}
            />
            <Amount
              label="How many minutes of exercise do you get per week?"
              max={10080}
              value={g.activityMinutes}
              set={(activityMinutes) => answer({ activityMinutes })}
            />
            <Amount
              label="On how many days a week do you train your muscles?"
              max={7}
              value={g.strengthDays}
              set={(strengthDays) => answer({ strengthDays })}
            />
          </div>
          <small>
            For exercise minutes, count a brisk walk once and each minute of vigorous activity
            twice.
          </small>
          <details>
            <summary>Optional health comparisons</summary>
            <Amount
              label="How many sugar-sweetened drinks did you have yesterday?"
              max={50}
              value={g.sugaryDrinks}
              set={(sugaryDrinks) => answer({ sugaryDrinks })}
            />
            <small>
              Count regular soda, fruit drinks and sweetened bottled teas. Exclude diet drinks and
              pure fruit juice.
            </small>
            {national && profile.age < cancerHorizon && (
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
                I have never had an invasive cancer diagnosis. Include the national first-diagnosis
                scenario before age 85.
              </label>
            )}
            {!national && (
              <p>
                First-cancer scenarios use national SEER incidence and mortality. Select the
                all-residents population group to include them.
              </p>
            )}
            {profile.age >= cancerHorizon && (
              <p>The first-diagnosis observation window ends at age 85.</p>
            )}
            {profile.age >= 50 && (
              <label className="mf-check">
                <input
                  type="checkbox"
                  checked={includeClinical}
                  onChange={(e) => setIncludeClinical(e.target.checked)}
                />
                Include the US four-year Lee comparison
              </label>
            )}
          </details>
        </fieldset>
        {profile.age >= 50 && includeClinical && (
          <ClinicalFields value={clinical} onChange={setClinical} />
        )}
      </>
    );
  return (
    <fieldset className="question-panel">
      <legend>Relationships and support</legend>
      <div className="mf-fields">
        <Pick
          label="Have you ever been in a romantic relationship?"
          options={datingOptions}
          value={g.dating}
          set={(dating) => answer({ dating })}
        />
        <label>
          What is your marital history?
          <select
            value={profile.status}
            onChange={(e) => change({ status: e.target.value as LocalProfile['status'] })}
          >
            {['never married', 'married', 'previously married'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <Amount
          label="How many close friends do you have?"
          max={999}
          value={g.closeFriends}
          set={(closeFriends) => answer({ closeFriends })}
        />
        <Pick
          label="When you need support, can you count on someone?"
          options={supportOptions}
          value={g.support}
          set={(support) => answer({ support })}
        />
        <Pick
          label="What matters most to you over the next year?"
          options={priorities}
          value={g.priority}
          set={(priority) => answer({ priority })}
        />
      </div>
      {profile.status === 'never married' && profile.age < 40 && (
        <label>
          Include first-marriage scenarios before 40?
          <select
            value={profile.familyReference}
            onChange={(e) =>
              change({ familyReference: e.target.value as LocalProfile['familyReference'] })
            }
          >
            <option value="none">Skip this comparison</option>
            <option value="women">Use the NSFG women’s reference</option>
            <option value="men">Use the NSFG men’s reference</option>
          </select>
          <small>The historical NSFG reference covers first opposite-sex marriages.</small>
        </label>
      )}
      <details>
        <summary>Add a detail in your own words</summary>
        <label>
          What else should your circle know?
          <textarea
            rows={2}
            maxLength={240}
            value={profile.context}
            onChange={(e) => change({ context: e.target.value })}
          />
        </label>
      </details>
    </fieldset>
  );
}
