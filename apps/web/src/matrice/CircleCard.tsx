import { useState } from 'react';
import { categories, type LocalPerson } from '../../../../packages/shared/src/matrice/contracts';
import { readWhatsApp, styleSummary, type ChatStat } from './whatsapp';
export default function CircleCard({
  person,
  index,
  onChange,
}: {
  person: LocalPerson;
  index: number;
  onChange: (p: LocalPerson) => void;
}) {
  const [authors, setAuthors] = useState<Map<string, ChatStat>>(),
    [error, setError] = useState('');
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
      <details>
        <summary>Use a WhatsApp export</summary>
        <p>
          In the one-to-one chat, choose Export chat, then Without media. Select the .txt or .zip
          and the person who wrote the messages.
        </p>
        <input
          aria-label={'WhatsApp export for person ' + (index + 1)}
          type="file"
          accept=".txt,.zip"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setError('');
            setAuthors(undefined);
            update({ style: '' });
            try {
              setAuthors(await readWhatsApp(f));
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Could not read the export.');
            }
          }}
        />
        {authors && (
          <label>
            Message author
            <select
              defaultValue=""
              onChange={(e) => {
                const stat = authors.get(e.target.value);
                update({ style: stat ? styleSummary(stat) : '' });
              }}
            >
              <option value="">Choose the person</option>
              {[...authors].map(([name, s]) => (
                <option key={name} value={name}>
                  {name} · {s.count} messages
                </option>
              ))}
            </select>
          </label>
        )}
        {person.style && (
          <div className="mf-note">
            {person.style}{' '}
            <button
              type="button"
              onClick={() => {
                update({ style: '' });
                setAuthors(undefined);
              }}
            >
              Remove summary
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </details>
    </fieldset>
  );
}
