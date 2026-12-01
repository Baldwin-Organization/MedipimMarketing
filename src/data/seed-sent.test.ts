import { describe, expect, it } from 'vitest';
import { SENT_MAILINGS, buildSentMailings } from './seed-sent';

let n = 0;
const makeId = () => `id-${++n}`;

describe('sent mailings', () => {
  it('adds every mailing as done, in Belgium, by Nele', () => {
    const items = buildSentMailings(makeId, '2026-12-01T07:00:00.000Z');
    expect(items).toHaveLength(SENT_MAILINGS.length);
    expect(items.every((i) => i.type === 'email' && i.status === 'klaar' && i.owner === 'Nele' && i.countries.join() === 'BE')).toBe(true);
  });

  it('leaves a mailing alone that is already in the calendar', () => {
    const first = buildSentMailings(makeId, '2026-12-01T07:00:00.000Z');
    expect(buildSentMailings(makeId, '2026-12-01T08:00:00.000Z', first)).toEqual([]);
    expect(buildSentMailings(makeId, '2026-12-01T08:00:00.000Z', first.slice(1))).toHaveLength(1);
  });
});
