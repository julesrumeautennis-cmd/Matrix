import { useState } from 'react';
import { findSchools, schools } from '../../../../packages/shared/src/matrice/evidence';
export default function SchoolPicker({
  selected,
  onChange,
}: {
  selected: string;
  onChange: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const chosen = schools[selected];
  const choices = open && query.trim().length >= 2 ? findSchools(query) : [];
  return (
    <div className="mf-school">
      <label>
        College earnings reference
        <input
          type="search"
          value={open ? query : (chosen?.name ?? query)}
          placeholder="Search by school or city"
          maxLength={90}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            onChange('');
          }}
        />
      </label>
      {open && query.trim().length >= 2 && (
        <div className="mf-school-results">
          {choices.length ? (
            choices.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setQuery('');
                  setOpen(false);
                  onChange(s.id);
                }}
              >
                {s.name}{' '}
                <small>
                  {s.city}, {s.state}
                </small>
              </button>
            ))
          ) : (
            <small>No published median found.</small>
          )}
        </div>
      )}
    </div>
  );
}
