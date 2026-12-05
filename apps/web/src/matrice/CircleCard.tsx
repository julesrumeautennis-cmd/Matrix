import { categories, type LocalPerson } from '../../../../packages/shared/src/matrice/contracts';
import Dictation from './Dictation';
export default function CircleCard({
  person,
  index,
  onChange,
  onDictating,
  language,
}: {
  person: LocalPerson;
  index: number;
  language: string;
  onChange: (p: LocalPerson) => void;
  onDictating: (busy: boolean) => void;
}) {
  const eligible =
    person.age !== null &&
    person.age >= 18 &&
    ['partner', 'friend', 'best friend', 'colleague', 'other'].includes(person.role) &&
    person.influence === 'current';
  const update = (patch: Partial<LocalPerson>) => onChange({ ...person, ...patch });
  return (
    <fieldset className="mf-seat">
      <legend>
        Person {index + 1}
        {person.name ? ' · ' + person.name : ''}
      </legend>
      <div className="mf-fields">
        <label>
          First name or alias
          <input
            value={person.name}
            maxLength={64}
            required
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label>
          Relationship
          <select
            aria-label="Relationship"
            value={person.role}
            onChange={(e) =>
              update({ role: e.target.value as LocalPerson['role'], candidate: false })
            }
          >
            {categories.map((r) => (
              <option key={r} value={r}>
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Age, if known
          <input
            type="number"
            min="0"
            max="110"
            value={person.age ?? ''}
            onChange={(e) => {
              const age = e.target.value === '' ? null : Number(e.target.value);
              update({ age, candidate: age !== null && age >= 18 && person.candidate });
            }}
          />
        </label>
        <label>
          Presence
          <select
            value={person.influence}
            onChange={(e) =>
              update({ influence: e.target.value as LocalPerson['influence'], candidate: false })
            }
          >
            <option value="current">In my life now</option>
            <option value="remembered">A remembered influence</option>
          </select>
        </label>
      </div>
      <div className="person-description">
        <label htmlFor={'person-note-' + index}>How would you describe them?</label>
        <textarea
          id={'person-note-' + index}
          maxLength={600}
          rows={3}
          value={person.note}
          onChange={(e) => update({ note: e.target.value })}
          placeholder="When you need help, what would they say or do?"
        />
        <Dictation
          name={person.name || 'person ' + (index + 1)}
          language={language}
          full={person.note.length >= 600}
          onDictating={onDictating}
          onText={(text) => {
            const combined = [person.note.trim(), text].filter(Boolean).join(' ');
            update({ note: combined.slice(0, 600) });
            return combined.length <= 600;
          }}
        />
      </div>
      {eligible && (
        <label className="mf-check">
          <input
            type="checkbox"
            checked={person.candidate}
            onChange={(e) => update({ candidate: e.target.checked })}
          />
          Include this adult in fictional partner scenarios
        </label>
      )}
      {person.style && (
        <div className="mf-note">
          <small>WhatsApp summary · {person.style}</small>{' '}
          <button type="button" onClick={() => update({ style: '' })}>
            Remove summary
          </button>
        </div>
      )}
    </fieldset>
  );
}
