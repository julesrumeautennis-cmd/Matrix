import { useEffect, useRef, useState } from 'react';
import { type LocalPerson } from '../../../../packages/shared/src/matrice/contracts';
import { SourceIcon } from '../matrix/Chrome';
import { readWhatsApp } from './whatsapp';
import {
  assignChats,
  applyChats,
  commonSelf,
  suggestPerson,
  type ChatImport as Import,
} from './chatPeople';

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
  const [self, setSelf] = useState('');
  useEffect(() => {
    onPendingChange(reading || imports.length > 0);
  }, [imports.length, reading, onPendingChange]);
  async function read(files: File[]) {
    setNotice('');
    setErrors([]);
    if (imports.length + files.length > 5) {
      setErrors(['Review up to five exports at a time. Apply or remove a file to make room.']);
      return;
    }
    setReading(true);
    const items: Import[] = [],
      messages: string[] = [];
    for (const f of files) {
      try {
        const authors = await readWhatsApp(f);
        items.push({ key: next.current++, file: f.name, authors, author: '', seat: '' });
      } catch (e) {
        messages.push(
          f.name + ' · ' + (e instanceof Error ? e.message : 'Could not read this file.'),
        );
      }
    }
    const combined = [...imports, ...items];
    const me = self || commonSelf(combined);
    setSelf(me);
    setImports(assignChats(combined, people, me));
    setErrors(messages);
    setReading(false);
  }
  function patch(key: number, values: Partial<Import>) {
    setImports((list) => {
      const updated = list.map((v) => (v.key === key ? { ...v, ...values } : v));
      if (values.author === undefined) return updated;
      const item = updated.find((v) => v.key === key)!;
      const used = new Set(
        updated.filter((v) => v.key !== key && v.seat !== '').map((v) => Number(v.seat)),
      );
      const exact = people.findIndex(
        (p) => p.name && p.name.trim().toLowerCase() === item.author.toLowerCase(),
      );
      const nextSeat = exact >= 0 ? exact : people.findIndex((p, i) => !p.name && !used.has(i));
      item.seat = nextSeat < 0 ? '' : String(nextSeat);
      return updated;
    });
  }
  const valid =
    imports.length > 0 &&
    imports.every((v) => v.authors.has(v.author) && v.seat !== '') &&
    new Set(imports.map((v) => v.seat)).size === imports.length &&
    new Set(imports.map((v) => v.author.normalize('NFKC').trim().toLowerCase())).size ===
      imports.length;
  function apply() {
    if (!valid) return;
    onChange(applyChats(imports, people));
    setNotice(
      imports.length +
        (imports.length === 1 ? ' person added or updated.' : ' people added or updated.') +
        ' Review their cards below.',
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
      {imports.length > 0 && (
        <label className="whose-export">
          Which name is yours in these chats?
          <select
            disabled={reading}
            value={self}
            onChange={(e) => {
              const name = e.target.value;
              setSelf(name);
              setImports(
                assignChats(
                  imports.map((v) => ({ ...v, author: '', seat: '' })),
                  people,
                  name,
                ),
              );
            }}
          >
            <option value="">Choose my name or match each chat below</option>
            {[...new Set(imports.flatMap((v) => [...v.authors.keys()]))].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <small>
            Matrix matches the other speaker to a card and suggests a relationship and description.
          </small>
        </label>
      )}
      {imports.map((item) => {
        const suggestion = suggestPerson(item);
        return (
          <div className="import-row" key={item.key}>
            <strong>{item.file}</strong>
            <div className="mf-fields">
              <label>
                Whose messages?
                <select
                  disabled={reading}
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
                <select
                  disabled={reading}
                  value={item.seat}
                  onChange={(e) => patch(item.key, { seat: e.target.value })}
                >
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
            {suggestion && (
              <div className="chat-suggestion">
                <strong>
                  {item.author} · {suggestion.role}
                </strong>
                <small>{suggestion.reason}. You can edit this on the card.</small>
                <p>{suggestion.description}</p>
              </div>
            )}{' '}
            <button
              disabled={reading}
              className="minor"
              type="button"
              onClick={() => setImports((list) => list.filter((v) => v.key !== item.key))}
            >
              Remove file
            </button>
          </div>
        );
      })}
      {imports.length > 0 && (
        <div className="import-actions">
          <button type="button" disabled={reading || !valid} onClick={apply}>
            Create or update people
          </button>
          <small>Each chat creates or updates one distinct person.</small>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      <p>
        <small>
          Raw messages stay on this device. Review the suggested descriptions and communication
          summaries before sending them to the agents.
        </small>
      </p>
    </section>
  );
}
