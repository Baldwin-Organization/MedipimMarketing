import { describe, expect, it } from 'vitest';
import { byLine } from './budget';
import { buildSeed, rebalance2027 } from './seed';
import { EMAIL_GOOGLE_BEFORE, SEARCH_CAMPAIGNS } from './seed-budget';
import type { Budget, Item } from './types';

const seed = () => { let n = 0; return buildSeed(() => `id${n++}`); };
const line = (data: { items: Item[]; budgets: Budget[] }, l: string) => byLine(data.items, data.budgets, 2027).rows.find((r) => r.line === l)!;

describe('2027 plan after the e-mail surplus moved to Google', () => {
  it('plans e-mail at € 5.000, Google with retargeting and two search campaigns, and the agency fee in the seed', () => {
    const data = seed();
    expect(line(data, 'email').budget).toBe(5000);
    expect(line(data, 'google')).toMatchObject({ budget: 23820, planned: 23820 });
    expect(line(data, 'agency')).toMatchObject({ budget: 18929, planned: 18929 });
    expect(data.budgets.reduce((n, b) => n + b.amount, 0)).toBe(189294);
    const search = data.items.filter((i) => SEARCH_CAMPAIGNS.some((c) => c.title === i.title));
    expect(search.map((i) => [i.title, i.budgetPlanned, i.owner])).toEqual([
      ['Google Ads zoekcampagne – producenten en merken', 4350, 'Ioana'],
      ['Google Ads zoekcampagne – softwarehuizen', 3000, 'Ioana'],
    ]);
    expect(search.every((i) => data.todos.some((t) => t.itemId === i.id))).toBe(true);
    expect(data.items.find((i) => i.title.startsWith('Google retargeting websitebezoekers (9'))!.description).toContain('Daarnaast lopen zoekcampagnes');
  });

  it('updates older data once and keeps amounts someone changed', () => {
    const fresh = seed();
    const added = new Set(fresh.items.filter((i) => SEARCH_CAMPAIGNS.some((c) => c.title === i.title) || i.channel === 'Marketingbureau').map((i) => i.id));
    const retargeting = fresh.items.find((i) => i.title.startsWith('Google retargeting websitebezoekers (9'))!;
    const older = {
      items: fresh.items.filter((i) => !added.has(i.id)).map((i) => (i.id === retargeting.id
        ? { ...i, description: i.description.replace(/Daarnaast lopen .*? van het Google-budget\./, 'Het is de enige Google-campagne en krijgt het volledige Google-budget.') }
        : i)),
      todos: fresh.todos.filter((t) => !added.has(t.itemId)),
      budgets: fresh.budgets.map((b) => (b.line === 'email' ? { ...b, amount: EMAIL_GOOGLE_BEFORE.email } : b.line === 'google' ? { ...b, amount: EMAIL_GOOGLE_BEFORE.google } : b)),
    };

    let m = 0;
    const changes = rebalance2027(older, () => `m${m++}`);
    expect(changes.budgets!.map((b) => [b.line, b.amount])).toEqual([['email', 5000], ['google', 23820]]);
    expect(changes.items!.map((i) => i.title)).toEqual([
      'Google Ads zoekcampagne – producenten en merken',
      'Google Ads zoekcampagne – softwarehuizen',
      retargeting.title,
      'Servicekost marketingbureau 2027',
    ]);
    expect(changes.items!.find((i) => i.id === retargeting.id)!.description).toBe(retargeting.description);
    expect(changes.items!.find((i) => i.channel === 'Marketingbureau')!.budgetPlanned).toBe(18929);

    const after = { items: [...older.items.filter((i) => i.id !== retargeting.id), ...changes.items!], todos: [...older.todos, ...changes.todos!], budgets: fresh.budgets };
    expect(rebalance2027(after, () => 'x')).toEqual({ budgets: [], items: [], todos: [] });

    const edited = { ...older, budgets: older.budgets.map((b) => (b.line === 'email' ? { ...b, amount: 9000 } : b)) };
    expect(rebalance2027(edited, () => 'x').budgets).toEqual([]);
  });
});
