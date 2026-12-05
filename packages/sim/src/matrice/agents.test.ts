import { describe, expect, it } from 'vitest';
import { AgentReport, socialInput, syntheticProfile } from '../../../shared/src/matrice/contracts';
import {
  distribution,
  history,
  findSchools,
  schools,
  leeIndex,
  marriageHazard,
  type Clinical,
} from '../../../shared/src/matrice/evidence';
import { firstCancerRisk } from '../../../shared/src/matrice/cancer';
import { runAgents, type Generate } from './agents';

const input = socialInput(syntheticProfile, 240412);
describe('conditional population evidence', () => {
  it('preserves the published open tail and conditional masses, including deaths this year', () => {
    for (const table of ['male', 'female', 'total'] as const) {
      const curve = distribution(65, table);
      expect(curve[0]!.mass).toBe(curve[0]!.qx);
      expect(curve.reduce((a, b) => a + b.mass, 0)).toBeCloseTo(1, 10);
      expect(curve.at(-1)!.age).toBe(100);
      const p = { ...syntheticProfile, age: 65, reference: table };
      const ages = Array.from({ length: 15000 }, (_, i) => history(p, 17, i + 1).deathAge);
      const freq = ages.filter((a) => a < 75).length / ages.length;
      expect(Math.abs(freq - curve.slice(0, 10).reduce((s, r) => s + r.mass, 0))).toBeLessThan(
        0.012,
      );
      expect(Math.min(...ages)).toBe(65);
    }
  });
  it('reproduces five-year SEER probabilities with death competing and censors diagnosis dates', () => {
    // Independent cells from the all-sites, all-races SEER 21 workbook, in percentages.
    expect(firstCancerRisk('total', 60, 65) * 100).toBeCloseTo(5.4261, 9);
    expect(firstCancerRisk('female', 80, 85) * 100).toBeCloseTo(8.5496, 9);
    expect(firstCancerRisk('male', 40, 45) * 100).toBeCloseTo(0.7327, 9);
    const p = { ...syntheticProfile, age: 60, firstCancer: true };
    let diagnosed = 0;
    for (let id = 1; id <= 12000; id++) {
      const h = history(p, 2791, id);
      if (h.firstCancer !== null) {
        expect(h.firstCancer).toBeGreaterThanOrEqual(60);
        expect(h.firstCancer).toBeLessThan(Math.min(85, h.deathAge + 1));
        if (h.firstCancer < 65) diagnosed++;
      }
    }
    expect(Math.abs(diagnosed / 12000 - 0.054261)).toBeLessThan(0.008);
    expect(history({ ...p, age: 85 }, 43, 12).firstCancer).toBeNull();
    expect(history({ ...p, firstCancer: undefined }, 43, 12).firstCancer).toBeNull();
    expect(socialInput(p, 42)).not.toHaveProperty('firstCancer');
    expect(firstCancerRisk('total', 84)).toBeLessThan(firstCancerRisk('total', 80));
  });
  it('returns a published earnings median only for matching institution records', () => {
    expect(Object.keys(schools)).toHaveLength(5289);
    expect(findSchools('DePaul Chicago')[0]).toMatchObject({ id: '144740', median: 75602 });
    expect(findSchools('an invented school of astronomy')).toEqual([]);
  });
  it('recovers the 25-to-30 first-marriage conditional survival and respects the study horizon', () => {
    expect(Math.exp(-5 * marriageHazard(25, 'women'))).toBeCloseTo((1 - 0.56) / (1 - 0.34));
    expect(marriageHazard(40, 'men')).toBe(0);
    expect(marriageHazard(30, 'none')).toBe(0);
    const p = { ...syntheticProfile, status: 'married' as const };
    for (let id = 1; id <= 100; id++) {
      const h = history(p, 0, id);
      expect(h.marriage).toBeNull();
      if (h.divorce !== null) expect(Math.floor(h.divorce)).toBeLessThanOrEqual(h.deathAge);
    }
  });
  it('keeps a complete Lee index within its eligible age and horizon', () => {
    const a: Clinical = {
      communityUS: true,
      sex: 'female',
      lowerBmi: false,
      diabetes: false,
      cancer: false,
      lung: false,
      heart: false,
      smoke: false,
      bathing: false,
      money: false,
      walking: false,
      pushing: false,
    };
    expect(leeIndex(49, a)).toBeNull();
    expect(leeIndex(66)).toBeNull();
    expect(leeIndex(65, { ...a, sex: 'male', smoke: true })).toEqual({
      points: 6,
      fourYearRisk: '15%',
    });
    expect(
      leeIndex(86, { ...a, bathing: true, walking: true, cancer: true, diabetes: true }),
    ).toEqual({ points: 14, fourYearRisk: '64%' });
  });
});
it('passes a peer’s actual words into the second round, retries malformed output, and tags each turn', async () => {
  let bad = 0,
    replies = 0;
  const read: Generate = async (system, prompt) => {
    const seat = system.match(/seat (\d)/)![1];
    let answer: unknown;
    if (prompt.startsWith('Write two'))
      answer = {
        offer: [0, 1, 2].map((k) => `Seat ${seat} offer ${k}`),
        reply: ['Accepted', 'Another time', 'Declined'],
      };
    else if (prompt.includes('original situation')) {
      replies++;
      expect(prompt).toMatch(/Seat \d offer [012]/);
      answer = { choices: Array(20).fill(1) };
    } else if (bad++ < 2) answer = { choices: [] };
    else answer = { choices: Array(20).fill(0) };
    return { value: JSON.stringify(answer), input: 2, output: 1 };
  };
  const result = await runAgents(input, read);
  expect(AgentReport.safeParse(result).success).toBe(true);
  expect(result.worlds).toHaveLength(100);
  expect(replies).toBe(25);
  expect(result.worlds[0]!.turns[0]!.offerSource).toBe('fallback');
  expect(result.worlds[0]!.turns[0]!.replySource).toBe('model');
  expect(result.usage.retries).toBe(1);
  expect(result.usage.calls).toBe(56);
  await expect(
    runAgents(input, async () => {
      throw Error('disconnected');
    }),
  ).rejects.toThrow('No live agent');
});
