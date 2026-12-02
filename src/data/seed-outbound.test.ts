import { describe, expect, it } from 'vitest';
import { buildSeed } from './seed';
import { OUTBOUND, PREVIOUS_WAVES, WAVE_ADS_BUDGET, addOutbound, buildOutbound, focusOutbound } from './seed-outbound';
import { isFocusMarket } from './dimensions';
import { autoBudgetLine } from './budget';

const isoWeekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay() || 7;
const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

describe('CRM outbound', () => {
  it('runs three waves of two mails, a call round and LinkedIn Ads, plus a quarterly newsletter', () => {
    const items = build().items.filter((i) => i.campaign === OUTBOUND);
    const count = (type: string, channel: string) => items.filter((i) => i.type === type && i.channel === channel).length;
    expect(count('email', 'Outbound-sequentie')).toBe(6);
    expect(count('call', 'Klantcall')).toBe(3);
    expect(count('campaign', 'LinkedIn Ads')).toBe(3);
    expect(count('email', 'Nieuwsbrief industrie')).toBe(4);
    expect(items.every((i) => i.translations?.en?.title && i.translations.en.campaign && i.date.startsWith('2027'))).toBe(true);
  });

  it('starts with the national wholesalers in January and reaches the labs after the autumn fairs', () => {
    const firsts = build().items.filter((i) => i.campaign === OUTBOUND && i.title.includes('mail 1')).map((i) => [i.date, i.audiences.join()]);
    expect(firsts).toEqual([['2027-01-12', 'groothandels'], ['2027-03-09', 'groothandels'], ['2027-10-19', 'producenten']]);
  });

  it('books Bizzy credits on email and the ads on LinkedIn', () => {
    const items = build().items.filter((i) => i.campaign === OUTBOUND && i.budgetPlanned);
    const sum = (line: string) => items.filter((i) => autoBudgetLine(i) === line).reduce((s, i) => s + (i.budgetPlanned ?? 0), 0);
    expect(sum('email')).toBe(2500);
    expect(sum('linkedin')).toBe(3 * WAVE_ADS_BUDGET);
  });

  it('puts every mail, call and to-do on a weekday', () => {
    const data = build();
    const items = data.items.filter((i) => i.campaign === OUTBOUND);
    const todos = data.todos.filter((t) => items.some((i) => i.id === t.itemId));
    expect(todos.length).toBeGreaterThan(items.length);
    expect([...items.filter((i) => i.type !== 'campaign').map((i) => i.date), ...todos.map((t) => t.dueDate)].every((d) => isoWeekday(d) <= 5)).toBe(true);
  });

  it('is added once to data seeded before it existed', () => {
    const data = build();
    const without = { items: data.items.filter((i) => i.campaign !== OUTBOUND) };
    let n = 0;
    const added = addOutbound(without, () => `x${n++}`);
    expect(added.items).toHaveLength(16);
    expect(addOutbound({ items: [...without.items, ...added.items] }, () => 'y').items).toHaveLength(0);
  });

  it('targets only the active markets and the countries we explore', () => {
    expect(build().items.filter((i) => i.campaign === OUTBOUND).every((i) => i.countries.length > 0 && i.countries.every(isFocusMarket))).toBe(true);
  });

  it('narrows older data to those countries once: drops the wave outside them and renumbers the labs wave, keeping edited text', () => {
    let n = 0;
    const before = buildOutbound(() => `o${n++}`, '2026-12-01T00:00:00Z', PREVIOUS_WAVES).items;
    const edited = before.find((i) => i.title.startsWith('Golf 4 · mail 1'))!;
    const done = before.find((i) => i.title.startsWith('Golf 3 · belronde'))!;
    const data = { items: before.map((i) => (i === edited ? { ...i, description: 'Eigen tekst' } : i === done ? { ...i, status: 'klaar' as const } : i)) };
    const changes = focusOutbound(data);
    expect(changes.deleteItems).toHaveLength(3);
    expect(changes.deleteItems).not.toContain(done.id);
    const gone = new Set(changes.deleteItems);
    const after = data.items.filter((i) => !gone.has(i.id)).map((i) => changes.items.find((c) => c.id === i.id) ?? i);
    const fresh = buildOutbound(() => 'f', '2026-12-01T00:00:00Z').items;
    const shape = (i: { title: string; countries: string[]; budgetPlanned?: number }) => `${i.title}|${i.countries.join()}|${i.budgetPlanned ?? ''}`;
    expect(after.filter((i) => i !== data.items.find((d) => d.id === done.id)).map(shape).sort()).toEqual(fresh.map(shape).sort());
    expect(after.find((i) => i.id === edited.id)).toMatchObject({ title: expect.stringMatching(/^Golf 3 · mail 1/), description: 'Eigen tekst' });
    expect(focusOutbound({ items: after })).toEqual({ items: [], deleteItems: [] });
  });
});
