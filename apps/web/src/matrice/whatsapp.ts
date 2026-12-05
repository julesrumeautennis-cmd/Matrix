import { unzipSync, strFromU8 } from 'fflate';

// iOS and Android use locale-dependent dates, optional seconds and direction marks.
const stamp =
  /^(?:\[)?\d{1,4}[./-]\d{1,2}[./-]\d{1,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?\s*m\.?)?(?:\]\s*|\s+[-–]\s+)(.*)$/i;
const systemOrMedia =
  /<(?:media omitted|m[eé]dias? omis|attached:)[^>]*>|^(?:image|audio|video|sticker|document) omitted$|^this message was deleted$|message supprimé|end-to-end encrypted|chiffrés de bout en bout/i;
const topics = {
  sport: /\b(tennis|sport|run|running|foot|basket|gym|training)\b/i,
  family: /\b(mom|dad|sister|brother|family|famille|maman|papa|soeur|frère)\b/i,
  study: /\b(exam|examens?|cours|campus|class|homework|university|université)\b/i,
  work: /\b(travail|boulot|deadline|client|job|interview|réunion|meeting)\b/i,
};
export type ChatStat = {
  count: number;
  words: number;
  questions: number;
  emojis: number;
  planning: number;
  topics: Record<string, number>;
};
export function speakers(text: string) {
  const people = new Map<string, ChatStat>();
  let author = '',
    parts: string[] = [];
  function finish() {
    const message = parts.join(' ').trim();
    if (!author || !message || systemOrMedia.test(message)) return;
    const stat = people.get(author) ?? {
      count: 0,
      words: 0,
      questions: 0,
      emojis: 0,
      planning: 0,
      topics: {} as Record<string, number>,
    };
    stat.count++;
    stat.words += message.split(/\s+/).length;
    stat.questions += Number(message.includes('?'));
    stat.emojis += Number(/\p{Extended_Pictographic}/u.test(message));
    stat.planning += Number(
      /\b(demain|tomorrow|weekend|week-end|plan|samedi|saturday|vendredi|friday|meet)\b/i.test(
        message,
      ),
    );
    for (const [topic, pattern] of Object.entries(topics)) {
      if (pattern.test(message)) stat.topics[topic] = (stat.topics[topic] ?? 0) + 1;
    }
    people.set(author, stat);
  }
  for (const line of text
    .replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/[\u202f\u00a0]/g, ' ')
    .split(/\r?\n/)) {
    const header = stamp.exec(line);
    if (!header) {
      if (author) parts.push(line);
      continue;
    }
    finish();
    const split = header[1]!.match(/^([^:]{1,110}):\s?(.*)$/);
    author = split?.[1]?.trim() ?? '';
    parts = split ? [split[2]!] : [];
  }
  finish();
  if (!people.size)
    throw Error('No dated WhatsApp messages were found. Export the chat without media.');
  if (people.size > 2) throw Error('Choose a one-to-one export for this person.');
  return people;
}
export function styleSummary(s: ChatStat) {
  const recurring = Object.entries(s.topics)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([k, v]) => `${k} (${v})`)
    .join(', ');
  const style = `${s.count} messages, ${Math.round(s.words / s.count)} words per message, ${Math.round((100 * s.questions) / s.count)}% ask a question, ${Math.round((100 * s.emojis) / s.count)}% use emoji, ${Math.round((100 * s.planning) / s.count)}% mention plans.`;
  return recurring ? `${style} Topic keyword counts include ${recurring}.` : style;
}
export async function readWhatsApp(file: File) {
  const max = 8 * 1024 * 1024;
  if (file.size > max) throw Error('Choose a text export or ZIP smaller than 8 MB.');
  if (/\.txt$/i.test(file.name)) return speakers(await file.text());
  if (!/\.zip$/i.test(file.name)) throw Error('Choose a WhatsApp .txt or .zip export.');
  let entries = 0,
    expanded = 0;
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter(entry) {
      if (!/\.txt$/i.test(entry.name) || entry.name.includes('__MACOSX/')) return false;
      entries++;
      expanded += entry.originalSize;
      if (entries > 1 || expanded > max) throw Error('Choose a single chat text file under 8 MB.');
      return true;
    },
  });
  const data = Object.values(zip)[0];
  if (!data) throw Error('The ZIP needs one WhatsApp .txt file.');
  return speakers(strFromU8(data));
}
