import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { readWhatsApp, speakers, styleSummary } from './whatsapp';
const android =
  '12/4/26, 9:35 PM - Alice: Tomorrow?\nSecond line.\n12/4/26, 9:36 PM - Sam: <Media omitted>\n12/4/26, 9:37 PM - Sam: Sure 😃';
const ios = '\u200e[04/12/2026, 21:35:20] Alice: Demain ?\r\n[04/12/2026, 21:36:01] Sam: Oui.';
describe('local chat import', () => {
  it('separates direct-chat authors across common iOS and Android formats', () => {
    const a = speakers(android);
    expect([...a.keys()]).toEqual(['Alice', 'Sam']);
    expect(a.get('Alice')?.words).toBe(3);
    expect(a.get('Sam')?.count).toBe(1);
    expect(a.get('Sam')?.emojis).toBe(1);
    expect(styleSummary(speakers(ios).get('Alice')!)).toContain('100% ask a question');
    expect(() => speakers(android + '\n12/4/26, 9:41 PM - Other: group')).toThrow(/one-to-one/);
  });
  it('opens a single ZIP and only retains aggregate counts', async () => {
    const zip = zipSync({ '_chat.txt': strToU8(ios), 'media/photo.jpg': new Uint8Array([1]) });
    const f = new File([new Uint8Array(zip).buffer], 'Chat.zip');
    const stats = await readWhatsApp(f);
    expect(stats.size).toBe(2);
    expect(JSON.stringify([...stats.values()])).not.toContain('Demain');
  });
});
