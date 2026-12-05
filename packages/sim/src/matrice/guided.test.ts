import { describe, expect, it } from 'vitest';
import {
  LocalProfile,
  SocialInput,
  situation,
  socialInput,
  syntheticProfile,
} from '../../../shared/src/matrice/contracts';
import {
  candidateSeats,
  distribution,
  history,
  selectedTable,
} from '../../../shared/src/matrice/evidence';
import { includesCancer } from '../../../shared/src/matrice/cancer';
import {
  agentBackground,
  Guided,
  majorBenchmark,
  majorNames,
  PopulationGroup,
  profileComparisons,
} from '../../../shared/src/matrice/guided';
import { exportReport, Saved } from '../../../../apps/web/src/matrice/reportFile';
import example from '../../../../apps/web/public/data/matrice-benchmark.json';
import guidedExample from '../../../../apps/web/public/data/matrice-guided-example.json';

describe('guided profiles and published measures', () => {
  const guided = Guided.parse({
    activity: 'Studying',
    major: 'Computer Science',
    internationalStudent: true,
    happiness: 0,
    closeFriends: 0,
    workHours: 0,
    sleepHours: 6,
    activityMinutes: 150,
    strengthDays: 2,
    residence: 'United States',
    birthRegion: 'Europe',
    grewUpWith: 'Extended family',
    sugaryDrinks: 0,
  });
  it('validates field bounds, preserves zero and limits the social payload to reviewed dimensions', () => {
    const p = LocalProfile.parse({ ...syntheticProfile, mortalityGroup: 'white', guided });
    const b = socialInput(p, 0).background;
    expect(b).toEqual({
      activity: 'Studying',
      major: 'Computer Science',
      internationalStudent: true,
      happiness: 0,
      closeFriends: 0,
      workHours: 0,
      grewUpWith: 'Extended family',
    });
    expect(agentBackground({ residence: 'Outside the US' })).toBeUndefined();
    expect(
      SocialInput.safeParse({ ...socialInput(p, 0), background: { ...b, sleepHours: 5 } }).success,
    ).toBe(false);
    expect(Guided.safeParse({ happiness: 11 }).success).toBe(false);
    expect(Guided.safeParse({ major: 'Unknown major' }).success).toBe(false);
  });
  it('reproduces the published wages and separates the comparison populations', () => {
    expect(majorNames).toHaveLength(73);
    expect(majorBenchmark('Computer Science')).toEqual({
      early: 87000,
      mid: 120000,
      unemployment: 7,
      underemployment: 19.1,
    });
    const rows = profileComparisons(guided, 24);
    const details = rows.map((x) => x.detail).join(' ');
    for (const evidence of [
      '$87,000',
      '$120,000',
      '19.1%',
      '8%',
      '0/10',
      '150',
      'at least 7',
      '49.3%',
    ])
      expect(details).toContain(evidence);
    expect(profileComparisons({ sugaryDrinks: 2 }, 19)).toEqual([]);
    expect(profileComparisons({ closeFriends: 3 }, 35)[0]?.detail).toContain('53%');
    expect(profileComparisons({ closeFriends: 7 }, 35)[0]?.detail).toContain('38%');
    expect(profileComparisons({}, 45)).toEqual([]);
  });
  it('maps every official sex and origin table and normalizes the conditional distributions', () => {
    const all = new Set<string>();
    for (const [i, group] of PopulationGroup.options.entries()) {
      for (const [j, sex] of (['total', 'male', 'female'] as const).entries()) {
        const t = selectedTable(sex, group);
        all.add(t.sha256);
        expect(t.source).toContain('Table' + String(1 + 3 * i + j).padStart(2, '0') + '.xlsx');
        for (const age of [18, 45, 80, 99]) {
          const curve = distribution(age, sex, group);
          expect(curve[0]!.mass).toBe(t.qx[age]);
          expect(curve.at(-1)).toMatchObject({ age: 100, qx: 1, after: 0 });
          expect(curve.reduce((sum, x) => sum + x.mass, 0)).toBeCloseTo(1, 10);
        }
      }
    }
    expect(all.size).toBe(18);
    expect(distribution(45, 'total')).toEqual(distribution(45, 'total', 'all'));
    expect(
      includesCancer({ ...syntheticProfile, firstCancer: true, mortalityGroup: 'white' }),
    ).toBe(false);
  });
  it('uses the selected cohort for draws and permits only nominated adult best friends', () => {
    const profile = LocalProfile.parse({ ...syntheticProfile, mortalityGroup: 'asian' });
    expect(Array.from({ length: 40 }, (_, i) => history(profile, 573, i).deathAge)).not.toEqual(
      Array.from({ length: 40 }, (_, i) => history(syntheticProfile, 573, i).deathAge),
    );
    profile.people[0] = { ...profile.people[0]!, role: 'best friend', age: null, candidate: true };
    expect(candidateSeats(profile)).not.toContain(0);
    profile.people[0].age = 25;
    expect(candidateSeats(profile)).toContain(0);
    profile.people[0].candidate = false;
    expect(candidateSeats(profile)).not.toContain(0);
  });
  it('adds seeded scenes with independent random streams and reproduces existing reports', () => {
    const b = agentBackground(guided);
    const selected = Array.from({ length: 100 }, (_, i) => situation(13, i + 1, b));
    expect(selected.some((s) => s.scene.includes('Computer Science'))).toBe(true);
    for (const [i, s] of selected.entries()) {
      const base = situation(13, i + 1);
      expect({ ...s, scene: base.scene }).toEqual(base);
      expect(s).toEqual(situation(13, i + 1, b));
    }
    const old = Saved.parse(example);
    expect(exportReport(old).trajectories).toHaveLength(100);
    const report = exportReport({
      ...old,
      profile: { ...old.profile, guided, mortalityGroup: 'white' },
    });
    expect(report.profileComparisons).toEqual(profileComparisons(guided, old.profile.age));
    expect(report.populationReference.source).toMatch(/Table16.xlsx$/);
    expect(report.curve.reduce((sum, r) => sum + r.sampleCount, 0)).toBe(100);
  });
});

it('opens the recorded public visitor example with its five imported people and original receipt', () => {
  const saved = Saved.parse(guidedExample);
  expect(saved.fictionalExample).toBe(true);
  expect(saved.provider).toBe('vercel-sandbox');
  expect(saved.profile.people.every((person) => person.style && person.note)).toBe(true);
  expect(saved.profile.people.some((person) => person.role === 'best friend')).toBe(true);
  expect(saved.profile.guided?.major).toBe('Computer Science');
  const exported = exportReport(saved);
  expect(exported.trajectories).toHaveLength(100);
  expect(exported.curve.reduce((count, row) => count + row.sampleCount, 0)).toBe(100);
  expect(exported.profileComparisons.some((row) => row.detail.includes('$87,000'))).toBe(true);
});
