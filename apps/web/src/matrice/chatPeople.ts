import type { LocalPerson } from '../../../../packages/shared/src/matrice/contracts';
import type { ChatStat } from './whatsapp';
import { styleSummary } from './whatsapp';
export type ChatImport = {
  key: number;
  file: string;
  authors: Map<string, ChatStat>;
  author: string;
  seat: string;
};
type Role = LocalPerson['role'];
const norm = (s: string) => s.normalize('NFKC').trim().toLowerCase();
const contactNames: Partial<Record<Role, RegExp>> = {
  parent: /^(?:mom|mum|dad|mother|father|maman|papa)$/i,
  sibling: /^(?:my (?:brother|sister)|mon frère|ma s[oœ]ur)$/i,
  'best friend': /^(?:bestie|bff|best friend|meilleure amie?|meilleur ami)$/i,
  partner: /^(?:my (?:wife|husband|partner|boyfriend|girlfriend)|mon mari|ma femme)$/i,
};
export function commonSelf(chats: ChatImport[]) {
  if (chats.length < 2 || chats.some((c) => c.authors.size !== 2)) return '';
  const common = [...chats[0]!.authors.keys()].filter((name) =>
    chats.every((c) => [...c.authors.keys()].some((a) => norm(a) === norm(name))),
  );
  return common.length === 1 ? common[0]! : '';
}
export function assignChats(chats: ChatImport[], people: LocalPerson[], self: string) {
  const items = chats.map((item) => {
    const names = [...item.authors.keys()];
    const mine =
      self || names.find((name) => ['you', 'vous', 'me', 'moi'].includes(norm(name))) || '';
    const other =
      mine && names.some((a) => norm(a) === norm(mine))
        ? names.filter((a) => norm(a) !== norm(mine))
        : [];
    const file = norm(item.file.replace(/\.(?:txt|zip)$/i, '')).replace(
      /^(?:whatsapp chat (?:with|[-–])|discussion whatsapp avec|chat whatsapp (?:avec|con))\s*/i,
      '',
    );
    const hinted = names.filter(
      (a) => norm(a) === file || people.some((p) => p.name && norm(p.name) === norm(a)),
    );
    const author =
      other.length === 1 ? other[0]! : item.author || (hinted.length === 1 ? hinted[0]! : '');
    return { ...item, author, seat: author === item.author ? item.seat : '' };
  });
  const taken = new Set(items.filter((item) => item.seat !== '').map((item) => Number(item.seat)));
  for (const item of items) {
    if (item.seat !== '') continue;
    const index = item.author
      ? people.findIndex((p) => p.name && norm(p.name) === norm(item.author))
      : -1;
    if (index >= 0) {
      item.seat = String(index);
      taken.add(index);
    }
  }
  for (const item of items) {
    if (!item.author || item.seat !== '') continue;
    const index = people.findIndex((p, i) => !p.name.trim() && !taken.has(i));
    if (index >= 0) {
      item.seat = String(index);
      taken.add(index);
    }
  }
  return items;
}
export function suggestPerson(item: ChatImport) {
  const style = item.authors.get(item.author);
  if (!style) return null;
  const label = item.author.replace(/[^\p{L}\p{N}\s]/gu, '').trim();
  const known = Object.entries(contactNames).find(([, pattern]) => pattern.test(label))?.[0] as
    Role | undefined;
  const other = [...item.authors].find(([name]) => name !== item.author)?.[1];
  const scores = { ...other?.addressed };
  for (const role of ['best friend', 'partner', 'sibling', 'colleague'] as const)
    if (style.addressed[role]) scores[role] = (scores[role] ?? 0) + style.addressed[role]!;
  if (style.addressed.parent) scores.child = (scores.child ?? 0) + style.addressed.parent;
  const explicit = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const spoken =
    explicit.length > 0 && explicit[0]![1] > (explicit[1]?.[1] ?? 0)
      ? (explicit[0]![0] as Role)
      : undefined;
  const role = known ?? spoken ?? 'friend';
  const reason = known
    ? 'Contact label'
    : spoken
      ? 'Direct relationship wording'
      : 'Friend is the starting suggestion';
  const topics = Object.entries(style.topics)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([term]) => term);
  const details = [
    style.communication.practicalHelp ? 'Offered practical help.' : '',
    style.communication.encouragement ? 'Used encouraging words.' : '',
    style.communication.checkIns ? 'Checked how you were doing.' : '',
    style.questions
      ? 'Asked questions in ' + style.questions + ' of ' + style.count + ' messages.'
      : '',
    style.planning ? 'Mentioned making plans.' : '',
    topics.length ? 'Talked about ' + topics.join(' and ') + '.' : '',
    style.emojis ? 'Used emoji in the conversation.' : '',
  ].filter(Boolean);
  const description = details.length
    ? details.join(' ')
    : 'Wrote ' +
      style.count +
      ' messages, averaging ' +
      Math.round(style.words / style.count) +
      ' words in this chat.';
  return { role, reason, description, style: styleSummary(style) };
}
export function applyChats(items: ChatImport[], people: LocalPerson[]) {
  const result = [...people];
  const usedSeats = new Set<number>(),
    usedAuthors = new Set<string>();
  for (const item of items) {
    const i = Number(item.seat),
      existing = result[i],
      suggestion = suggestPerson(item);
    if (item.seat === '' || !existing || !suggestion)
      throw Error('Match every chat before applying it.');
    if (usedSeats.has(i) || usedAuthors.has(norm(item.author)))
      throw Error('Choose a different person and card for each chat.');
    usedSeats.add(i);
    usedAuthors.add(norm(item.author));
    const keepRole = !!existing.name && (existing.role !== 'friend' || !!existing.note);
    const role = keepRole ? existing.role : suggestion.role;
    result[i] = {
      ...existing,
      name: existing.name || item.author.slice(0, 64),
      role,
      note: existing.note || suggestion.description,
      style: suggestion.style,
      candidate: role === existing.role && existing.candidate,
    };
  }
  return result;
}
