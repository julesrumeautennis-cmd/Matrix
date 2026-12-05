import type { LocalProfile } from './contracts';
import risks from './cancer-risk.json';
import tables from './life-tables.json';

type Reference = LocalProfile['reference'];
type Hazard = (age: number) => number;

export const cancerHorizon = risks.endAge;
export function includesCancer(profile: LocalProfile) {
  return (
    profile.firstCancer === true &&
    profile.age < cancerHorizon &&
    (profile.mortalityGroup ?? 'all') === 'all'
  );
}

// Both clocks are alive at the start. A competing death removes the person from observation.
function cumulativeIncidence(reference: Reference, start: number, end: number, hazard: Hazard) {
  let eventFree = 1;
  let diagnosed = 0;
  for (let age = start; age < end; age++) {
    const lambda = hazard(age);
    const combined = lambda - Math.log1p(-tables[reference].qx[age]!);
    diagnosed += eventFree * (lambda / combined) * -Math.expm1(-combined);
    eventFree *= Math.exp(-combined);
  }
  return diagnosed;
}

function fitBand(reference: Reference, start: number, percent: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 48; i++) {
    const rate = (low + high) / 2;
    const risk = cumulativeIncidence(reference, start, start + risks.interval, () => rate);
    if (risk < percent / 100) low = rate;
    else high = rate;
  }
  return (low + high) / 2;
}

const references = ['total', 'female', 'male'] as const;
const fitted = new Map(
  references.map((ref) => [
    ref,
    risks.fiveYearPercent[ref].map((percent, band) =>
      fitBand(ref, risks.fromAge + band * risks.interval, percent),
    ),
  ]),
);
export function cancerHazard(reference: Reference, age: number) {
  const band = Math.floor((age - risks.fromAge) / risks.interval);
  return fitted.get(reference)![band] ?? 0;
}
export function firstCancerRisk(reference: Reference, start: number, end = cancerHorizon) {
  return cumulativeIncidence(reference, start, Math.min(end, cancerHorizon), (age) =>
    cancerHazard(reference, age),
  );
}
