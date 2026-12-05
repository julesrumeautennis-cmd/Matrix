import { type LocalProfile } from '../../../../packages/shared/src/matrice/contracts';
import { Clinical, clinicalQuestions } from '../../../../packages/shared/src/matrice/evidence';
import { cancerHorizon } from '../../../../packages/shared/src/matrice/cancer';
import SchoolPicker from './SchoolPicker';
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
export default function ProfileFields({
  profile,
  change,
  seed,
  setSeed,
  clinical,
  setClinical,
  includeClinical,
  setIncludeClinical,
}: {
  profile: LocalProfile;
  change: (patch: Partial<LocalProfile>) => void;
  seed: number;
  setSeed: (n: number) => void;
  clinical: Partial<Clinical>;
  setClinical: (v: Partial<Clinical>) => void;
  includeClinical: boolean;
  setIncludeClinical: (v: boolean) => void;
}) {
  return (
    <>
      {' '}
      <fieldset>
        <legend>Population references</legend>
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
            US life table
            <select
              value={profile.reference}
              onChange={(e) => change({ reference: e.target.value as LocalProfile['reference'] })}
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
          <SchoolPicker selected={profile.school} onChange={(school) => change({ school })} />
        </div>
        <p>
          US period rates apply throughout the statistical simulation. The optional NSFG reference
          describes first opposite-sex marriages before age 40. The simulation follows one marriage
          and any subsequent divorce.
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
                !!profile.firstCancer && !(profile.age >= 50 && includeClinical && clinical.cancer)
              }
              disabled={profile.age >= 50 && includeClinical && clinical.cancer}
              onChange={(e) => change({ firstCancer: e.target.checked })}
            />
            I have never been diagnosed with invasive cancer. Include first-diagnosis scenarios
            before age 85.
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
        <details>
          <summary>Reproduce the population sample</summary>
          <p>
            Each run starts with a random seed. Enter a previous seed to draw the same population
            events for the same profile.
          </p>{' '}
          <label>
            Simulation seed
            <input
              type="number"
              min="0"
              max="4294967295"
              required
              value={seed}
              onChange={(e) => {
                setSeed(Number(e.target.value));
              }}
            />
          </label>
        </details>
      </fieldset>
      {profile.age >= 50 && includeClinical && (
        <ClinicalFields value={clinical} onChange={setClinical} />
      )}
    </>
  );
}
