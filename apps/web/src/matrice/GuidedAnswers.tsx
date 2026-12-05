import type { Guided } from '../../../../packages/shared/src/matrice/guided';
export default function GuidedAnswers({ value }: { value?: Guided }) {
  if (!value) return null;
  const fields: [string, string | number | undefined][] = [
    ['Residence', value.residence],
    ['Birth region', value.birthRegion],
    ['Grew up with', value.grewUpWith],
    ['Sugary drinks yesterday', value.sugaryDrinks],
    ['Weekdays', value.activity],
    ['Degree', value.degree],
    ['Field', value.major],
    [
      'Studying abroad',
      value.internationalStudent === undefined
        ? undefined
        : value.internationalStudent
          ? 'Yes'
          : 'No',
    ],
    ['Paid work', value.workHours === undefined ? undefined : value.workHours + ' hours/week'],
    ['Household', value.household],
    ['Dating experience', value.dating],
    ['Close friends', value.closeFriends],
    ['Reliable support', value.support],
    ['Priority', value.priority],
    ['Happiness today', value.happiness === undefined ? undefined : value.happiness + '/10'],
    ['Sleep', value.sleepHours === undefined ? undefined : value.sleepHours + ' hours/night'],
    [
      'Weekly activity',
      value.activityMinutes === undefined
        ? undefined
        : value.activityMinutes + ' moderate-equivalent minutes',
    ],
    [
      'Strength work',
      value.strengthDays === undefined ? undefined : value.strengthDays + ' days/week',
    ],
  ];
  const answered = fields.filter(([, v]) => v !== undefined);
  return answered.length ? (
    <dl className="guided-answers">
      {answered.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  ) : null;
}
