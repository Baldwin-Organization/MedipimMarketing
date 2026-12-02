import { describe, expect, it } from 'vitest';
import { byLine } from './budget';
import { buildSeed, rebalance2027 } from './seed';
import { SEARCH_CAMPAIGNS, agencyFeeFor, agencyWithoutFairs, spread } from './seed-budget';
import { BUDGET_2027_AGENCY_WITHIN, SEED_BUDGETS } from './seed-content';
import type { Budget, Item } from './types';

const seed = () => { let n = 0; return buildSeed(() => `id${n++}`); };
const line = (data: { items: Item[]; budgets: Budget[] }, l: string) => byLine(data.items, data.budgets, 2027).rows.find((r) => r.line === l)!;
const amounts = (budgets: Budget[]) => Object.fromEntries(budgets.filter((b) => b.year === 2027).map((b) => [b.line, b.amount]));

describe('2027 budget plan', () => {
  it('plans Google with retargeting and two search campaigns, and the agency fee at 10% without the fairs, in the seed', () => {
    const data = seed();
    expect(amounts(data.budgets)).toEqual({
      beurzen_exposant: 60000, beurzen_bezoeker: 22000, email: 5524, linkedin: 16373, google: 26317, vakmedia: 18196,
      lidmaatschappen: 9104, chatgpt: 10916, agency: 10729, reserve: 10135,
    });
    expect(data.budgets.reduce((n, b) => n + b.amount, 0)).toBe(189294);
    expect(agencyFeeFor(data.budgets, 2027)).toBe(10729);
    expect(line(data, 'google')).toMatchObject({ budget: 26317, planned: 23820 });
    expect(line(data, 'agency')).toMatchObject({ budget: 10729, planned: 10729 });
    const search = data.items.filter((i) => SEARCH_CAMPAIGNS.some((c) => c.title === i.title));
    expect(search.map((i) => [i.title, i.budgetPlanned, i.owner])).toEqual([
      ['Google Ads zoekcampagne – producenten en merken', 4350, 'Ioana'],
      ['Google Ads zoekcampagne – softwarehuizen', 3000, 'Ioana'],
    ]);
    expect(search.every((i) => data.todos.some((t) => t.itemId === i.id))).toBe(true);
    expect(data.items.find((i) => i.title.startsWith('Google retargeting websitebezoekers (9'))!.description).toContain('Daarnaast lopen zoekcampagnes');
    expect(data.items.find((i) => i.channel === 'Marketingbureau')!.description).toContain('zonder de beurzen');
  });

  it('splits an amount in whole euros in proportion, the rounding to the largest remainders', () => {
    expect(spread(8200, [5000, 14820, 23820, 16470, 8240, 9880])).toEqual([524, 1553, 2497, 1726, 864, 1036]);
    expect(spread(10, [1, 1, 1])).toEqual([4, 3, 3]);
    expect(spread(5, [0, 0])).toEqual([0, 0]);
  });

  it('brings older data to the seeded plan once, keeping amounts someone changed', () => {
    const fresh = seed();
    const added = new Set(fresh.items.filter((i) => SEARCH_CAMPAIGNS.some((c) => c.title === i.title) || i.channel === 'Marketingbureau').map((i) => i.id));
    const retargeting = fresh.items.find((i) => i.title.startsWith('Google retargeting websitebezoekers (9'))!;
    const agencyItem = fresh.items.find((i) => i.channel === 'Marketingbureau')!;
    const older = {
      items: fresh.items.filter((i) => !added.has(i.id)).map((i) => (i.id === retargeting.id
        ? { ...i, description: i.description.replace(/Daarnaast lopen .*? van het Google-budget\./, 'Het is de enige Google-campagne en krijgt het volledige Google-budget.') }
        : i)),
      todos: fresh.todos.filter((t) => !added.has(t.itemId)),
      budgets: fresh.budgets.map((b) => ({ ...b, amount: b.line === 'agency' ? 18929 : BUDGET_2027_AGENCY_WITHIN[b.line] ?? b.amount })),
    };

    let m = 0;
    const first = rebalance2027(older, () => `m${m++}`);
    expect(first.budgets!.map((b) => [b.line, b.amount])).toEqual([['email', 5000], ['google', 23820]]);
    expect(first.items!.map((i) => i.title)).toEqual([...SEARCH_CAMPAIGNS.map((c) => c.title), retargeting.title, agencyItem.title]);
    expect(first.items!.find((i) => i.id === retargeting.id)!.description).toBe(retargeting.description);

    const merge = <T extends { id: string }>(base: T[], changes: T[]) => [...base.filter((b) => !changes.some((c) => c.id === b.id)), ...changes];
    const middle = { items: merge(older.items, first.items!), todos: [...older.todos, ...first.todos!], budgets: merge(older.budgets, first.budgets!) };
    const second = agencyWithoutFairs(middle);
    const after = { items: merge(middle.items, second.items), todos: middle.todos, budgets: merge(middle.budgets, second.budgets) };
    expect(amounts(after.budgets)).toEqual(amounts(SEED_BUDGETS));
    const fee = after.items.find((i) => i.channel === 'Marketingbureau')!;
    expect(fee).toMatchObject({ budgetPlanned: 10729, description: agencyItem.description });
    expect(fee.translations?.en?.description).toBe(agencyItem.translations?.en?.description);

    expect(rebalance2027(after, () => 'x')).toEqual({ budgets: [], items: [], todos: [] });
    expect(agencyWithoutFairs(after)).toEqual({ budgets: [], items: [] });

    const editedFee = { ...middle, budgets: middle.budgets.map((b) => (b.line === 'agency' ? { ...b, amount: 15000 } : b)) };
    expect(agencyWithoutFairs(editedFee)).toEqual({ budgets: [], items: [] });
    const editedEmail = { ...older, budgets: older.budgets.map((b) => (b.line === 'email' ? { ...b, amount: 9000 } : b)) };
    expect(rebalance2027(editedEmail, () => 'x').budgets).toEqual([]);
  });
});

describe('LinkedIn boosts in the seed', () => {
  it('boosts every 2027 post within the LinkedIn line, next to the three LinkedIn Ads waves', () => {
    const data = seed();
    const posts = data.items.filter((i) => i.type === 'social' && i.date.startsWith('2027'));
    expect(posts.length).toBeGreaterThan(50);
    expect(posts.every((i) => i.budgetPlanned === 125)).toBe(true);
    const linkedin = line(data, 'linkedin');
    expect(linkedin.planned).toBe(6000 + posts.length * 125);
    expect(linkedin.planned).toBeLessThanOrEqual(linkedin.budget);
    expect(data.items.filter((i) => i.type === 'social' && i.status === 'klaar').every((i) => i.budgetPlanned == null)).toBe(true);
  });
});
