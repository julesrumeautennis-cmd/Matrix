import { useEffect, useRef, useState } from 'react';
import { type LocalPerson } from '../../../../packages/shared/src/matrice/contracts';
import { SourceIcon } from '../matrix/Chrome';
import { readWhatsApp, styleSummary, type ChatStat } from './whatsapp';

type Import = {
  key: number;
  file: string;
  authors: Map<string, ChatStat>;
  author: string;
  seat: string;
};
const inactive = [
  ['instagram', 'Instagram'],
  ['imessage', 'iMessage'],
  ['snapchat', 'Snapchat'],
  ['gmail', 'Gmail'],
] as const;
export default function Connections({
  people,
  onChange,
  onPendingChange,
}: {
  people: LocalPerson[];
  onChange: (v: LocalPerson[]) => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const [imports, setImports] = useState<Import[]>([]),
    [errors, setErrors] = useState<string[]>([]),
    [reading, setReading] = useState(false),
    [notice, setNotice] = useState('');
  const next = useRef(0);
  useEffect(() => {
    onPendingChange(reading || imports.length > 0);
  }, [imports.length, reading, onPendingChange]);
  async function read(files: File[]) {
    setNotice('');
    setErrors([]);
    if (files.length > 5) {
      setErrors(['Choose up to five one-to-one exports at a time.']);
      return;
    }
    setReading(true);
    const items: Import[] = [],
      messages: string[] = [];
    for (const f of files) {
      try {
        const authors = await readWhatsApp(f);
        const match = [...authors.keys()].filter((a) =>
          people.some((p) => p.name && p.name.trim().toLowerCase() === a.toLowerCase()),
        );
        const author = match.length === 1 ? match[0]! : '';
        const seat = author
          ? people.findIndex((p) => p.name.trim().toLowerCase() === author.toLowerCase())
          : -1;
        items.push({
          key: next.current++,
          file: f.name,
          authors,
          author,
          seat: seat >= 0 ? String(seat) : '',
        });
      } catch (e) {
        messages.push(
          f.name + ' · ' + (e instanceof Error ? e.message : 'Could not read this file.'),
        );
      }
    }
    setImports(items);
    setErrors(messages);
    setReading(false);
  }
  function patch(key: number, values: Partial<Import>) {
    setImports((list) => list.map((v) => (v.key === key ? { ...v, ...values } : v)));
  }
  const valid =
    imports.length > 0 &&
    imports.every((v) => v.authors.has(v.author) && v.seat !== '') &&
    new Set(imports.map((v) => v.seat)).size === imports.length;
  function apply() {
    if (!valid) return;
    const result = [...people];
    for (const item of imports) {
      const n = Number(item.seat),
        person = result[n]!;
      result[n] = {
        ...person,
        name: person.name || item.author.slice(0, 64),
        style: styleSummary(item.authors.get(item.author)!),
      };
    }
    onChange(result);
    setNotice(
      imports.length +
        ' conversation ' +
        (imports.length === 1 ? 'summary' : 'summaries') +
        ' added to your circle.',
    );
    setImports([]);
  }
  return (
    <section className="connections" aria-labelledby="connections-title">
      <h2 id="connections-title">Bring in your conversations</h2>
      <p>
        In WhatsApp, open a one-to-one chat, select <strong>Export chat → Without media</strong>,
        then choose up to five .txt or .zip files here. Each file is read in this browser.
      </p>
      <div className="connectors">
        <label className="mf-file connector-active">
          <SourceIcon source="whatsapp" /> WhatsApp <span>Import exports ↗</span>
          <input
            aria-label="Import WhatsApp exports"
            type="file"
            accept=".txt,.zip"
            multiple
            disabled={reading}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length) void read(files);
            }}
          />
        </label>
        {inactive.map(([source, label]) => (
          <button
            key={source}
            type="button"
            disabled
            title="Unavailable"
            aria-label={label + ' unavailable'}
          >
            <SourceIcon source={source} />
            {label}
          </button>
        ))}
      </div>
      {reading && <p role="status">Reading your files locally…</p>}
      {errors.map((error, i) => (
        <p key={i} role="alert">
          {error}
        </p>
      ))}
      {imports.map((item) => (
        <div className="import-row" key={item.key}>
          <strong>{item.file}</strong>
          <div className="mf-fields">
            <label>
              Whose messages?
              <select
                value={item.author}
                onChange={(e) => patch(item.key, { author: e.target.value })}
              >
                <option value="">Choose the other person</option>
                {[...item.authors].map(([name, stat]) => (
                  <option key={name} value={name}>
                    {name} · {stat.count} messages
                  </option>
                ))}
              </select>
            </label>
            <label>
              Person in your circle
              <select value={item.seat} onChange={(e) => patch(item.key, { seat: e.target.value })}>
                <option value="">Choose a person</option>
                {people.map((p, i) => (
                  <option key={i} value={i}>
                    Person {i + 1}
                    {p.name ? ' · ' + p.name : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {item.author && <small>{styleSummary(item.authors.get(item.author)!)}</small>}{' '}
          <button
            className="minor"
            type="button"
            onClick={() => setImports((list) => list.filter((v) => v.key !== item.key))}
          >
            Remove file
          </button>
        </div>
      ))}
      {imports.length > 0 && (
        <div className="import-actions">
          <button type="button" disabled={!valid} onClick={apply}>
            Use selected chats
          </button>
          <small>Match each author to a different person before continuing.</small>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      <p>
        <small>
          Only the style summary you approve goes to the agents. Other connections are unavailable.
        </small>
      </p>
    </section>
  );
}
