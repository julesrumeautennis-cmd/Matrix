import { describe, expect, it } from 'vitest';
import { type LocalPerson } from '../../../../packages/shared/src/matrice/contracts';
import { speakers } from './whatsapp';
import { applyChats, assignChats, commonSelf, suggestPerson, type ChatImport } from './chatPeople';

const empty: LocalPerson = {
  name: '',
  age: null,
  role: 'friend',
  influence: 'current',
  note: '',
  style: '',
  candidate: false,
};
const circle = () => Array.from({ length: 5 }, () => ({ ...empty }));
function chat(
  key: number,
  other: string,
  mine: string,
  theirs: string,
  file = '_chat.txt',
): ChatImport {
  const authors = speakers(
    '[03/12/26, 16:00:00] Jules: ' + mine + '\n[03/12/26, 16:03:00] ' + other + ': ' + theirs,
  );
  return { key, authors, file, author: '', seat: '' };
}
describe('turning direct chats into editable people', () => {
  it('matches a shared sender across a batch and creates named people on separate cards', () => {
    const chats = [
      chat(0, 'Camille', 'Tu es ma meilleure amie.', 'Je crois en toi. Tennis demain ?'),
      chat(1, 'Luc', 'Coucou papa, à demain.', 'Je peux apporter le dîner.'),
    ];
    expect(commonSelf(chats)).toBe('Jules');
    const matches = assignChats(chats, circle(), commonSelf(chats));
    const people = applyChats(matches, circle());
    expect(people[0]).toMatchObject({
      name: 'Camille',
      age: null,
      role: 'best friend',
      candidate: false,
    });
    expect(people[0]!.note).toContain('encouraging');
    expect(people[0]!.note).toContain('sport');
    expect(people[1]).toMatchObject({ name: 'Luc', role: 'parent' });
    expect(people[1]!.note).toContain('practical help');
    expect(JSON.stringify(people)).not.toContain('Je crois en toi');
  });
  it('respects the direction of parent greetings and keeps third-person mentions under Friend', () => {
    for (const [msg, mine, role] of [
      ['Hey dad, are we meeting?', 'Hello', 'child'],
      ['My best friend and my wife are coming.', 'See you', 'friend'],
      ['Sure', 'You are my mentor.', 'mentor'],
      ['Sounds good.', 'Hello', 'friend'],
    ]) {
      const item = assignChats([chat(0, 'Jordan', mine!, msg!)], circle(), 'Jules')[0]!;
      expect(suggestPerson(item)?.role).toBe(role);
    }
  });
  it('uses one-to-one filenames or an explicit author for single or ambiguous exports', () => {
    const single = chat(0, 'Ren', 'Hi', 'Hi', 'WhatsApp Chat with Ren.txt');
    expect(assignChats([single], circle(), '')[0]).toMatchObject({ author: 'Ren', seat: '0' });
    expect(commonSelf([single])).toBe('');
    expect(assignChats([{ ...single, file: '_chat.txt' }], circle(), '')[0]).toMatchObject({
      author: '',
      seat: '',
    });
    expect(assignChats([{ ...single, file: '_chat.txt' }], circle(), 'Jules')[0]!.author).toBe(
      'Ren',
    );
  });
  it('reserves existing cards, preserves edits, and rejects duplicate mappings', () => {
    const people = circle();
    people[0] = { ...empty, name: 'Ren', role: 'colleague', note: 'My own description.' };
    const matches = assignChats(
      [chat(0, 'Zoe', 'Hello', 'Shall we meet?'), chat(1, 'Ren', 'Hey bestie', 'Hello')],
      people,
      'Jules',
    );
    expect(matches.map((c) => c.seat)).toEqual(['1', '0']);
    expect(applyChats(matches, people)[0]).toMatchObject({
      name: 'Ren',
      role: 'colleague',
      note: 'My own description.',
    });
    expect(() => applyChats([matches[0]!, { ...matches[1]!, seat: '1' }], people)).toThrow(
      /different/,
    );
    expect(() => applyChats([matches[0]!, { ...matches[0]!, seat: '2' }], people)).toThrow(
      /different/,
    );
  });
});
