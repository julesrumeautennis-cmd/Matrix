import { categories, type LocalPerson } from '../../../../packages/shared/src/matrice/contracts';
export default function CircleCard({
  person,
  index,
  onChange,
}: {
  person: LocalPerson;
  index: number;
  onChange: (p: LocalPerson) => void;
}) {
  const eligible =
    person.age >= 18 &&
    ['partner', 'friend', 'colleague', 'other'].includes(person.role) &&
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
            value={person.role}
            onChange={(e) =>
              update({ role: e.target.value as LocalPerson['role'], candidate: false })
            }
          >
            {categories.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Age now or when last known
          <input
            type="number"
            min="0"
            max="110"
            required
            value={person.age < 0 ? '' : person.age}
            onChange={(e) => update({ age: e.target.value === '' ? -1 : Number(e.target.value) })}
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
      <label>
        How do they respond when plans change?
        <input
          maxLength={240}
          value={person.note}
          onChange={(e) => update({ note: e.target.value })}
          placeholder="They suggest a new date and check in afterwards."
        />
      </label>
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
